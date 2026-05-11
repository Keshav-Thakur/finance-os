const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const router = express.Router();

// helper: process rows into ingest_jobs/ingest_rows (extracted from JSON CSV handler)
async function processRows(appLoc, rows, filename = 'upload.json', vendor = null) {
  // Ensure appLoc and pgPool exist; allow lazy pool init if DATABASE_URL present
  if (!appLoc) appLoc = {};
  if ((!appLoc || !appLoc.pgPool) && process.env.DATABASE_URL) {
    try {
      const { Pool } = require('pg');
      appLoc.pgPool = new Pool({ connectionString: process.env.DATABASE_URL });
      console.log('Initialized PG pool lazily from processRows');
    } catch (e) {
      console.warn('Failed to initialize PG pool lazily', e && e.message ? e.message : e);
    }
  }

  // If PG pool available, persist ingest job + ingest_rows
  if (appLoc && appLoc.pgPool) {
    const pool = appLoc.pgPool
    const client = await pool.connect()
    try {
      await client.query('BEGIN')

      // ensure a user exists
      const ures = await client.query('SELECT id FROM users LIMIT 1')
      let userId = ures.rows.length ? ures.rows[0].id : null
      if (!userId) {
        const email = 'importer+demo@local'
        const pwd_hash = 'DEMO'
        const uins = await client.query('INSERT INTO users (email, password_hash) VALUES ($1,$2) RETURNING id', [email, pwd_hash])
        userId = uins.rows[0].id
      }

      // create ingest job
      const file_hash = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`
      const jres = await client.query(`INSERT INTO ingest_jobs (user_id, original_filename, file_hash, vendor, status, total_rows, parsed_rows, duplicate_rows, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) RETURNING id`, [userId, filename, file_hash, vendor, 'awaiting_review', rows.length, 0, 0])
      const jobId = jres.rows[0].id

      let written = 0
      let duplicates = 0

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i]
        const keyObj = { date: r.date || r.Date || null, description: r.description || r.Description || null, amount: r.amount || r.AMOUNT || r.value || null, vendor: r.vendor || r.Vendor || null }
        const crypto = require('crypto')
        const row_hash = r.row_hash || crypto.createHash('sha256').update(JSON.stringify(keyObj)).digest('hex')
        const normalized = r
        const insertRes = await client.query(`INSERT INTO ingest_rows (job_id, row_index, row_hash, raw_data, normalized_data, transaction_date, description, debit, credit, currency, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()) ON CONFLICT (job_id, row_hash) DO NOTHING RETURNING id`, [jobId, i, row_hash, JSON.stringify(r), JSON.stringify(normalized), r.date || null, r.description || null, r.debit || null, r.credit || (r.amount < 0 ? Math.abs(r.amount) : null), r.currency || 'INR', 'staged'])
        if (insertRes.rowCount && insertRes.rowCount > 0) written++
        else duplicates++
      }

      await client.query('UPDATE ingest_jobs SET parsed_rows = $1, duplicate_rows = $2, status = $3, updated_at = now() WHERE id = $4', [written + duplicates, duplicates, 'awaiting_review', jobId])
      await client.query('COMMIT')
      return { job_id: jobId, rows: rows.length, written, duplicates, status: 'staged', db: true }
    } catch (e) {
      await client.query('ROLLBACK')
      console.error('db ingest failed', e && e.message ? e.message : e)
      return { error: 'db_ingest_failed', detail: e && e.message ? e.message : String(e) }
    } finally {
      client.release()
    }
  }

  // fallback to filesystem staging if no DB
  const job_id = `job-${Date.now()}-${randomUUID().slice(0,6)}`
  const out_path = path.join(BACKEND_STAGING, `${job_id}.jsonl`)
  fs.writeFileSync(out_path, rows.map(r => JSON.stringify(r)).join('\n'))
  return { job_id, rows: rows.length, status: 'staged', out_path }
}


// PDF upload endpoint (Sprint 3 Step 1)
// - Accept multipart/form-data field "file"
// - Try text extraction using pdf-parse (if installed)
// - Save extracted text or raw PDF to staging for debugging
// - Return job_id and a short text preview when extraction succeeds
router.post('/pdf', async (req, res) => {
  try {
    if (!req.files || !req.files.file) {
      return res.status(400).json({ error: 'file required', example: 'use form field "file"' });
    }
    const file = req.files.file;
    const job_id = `pdfjob-${Date.now()}-${randomUUID().slice(0,6)}`;
    const outTxt = path.join(BACKEND_STAGING, `${job_id}.txt`);
    const outMeta = path.join(BACKEND_STAGING, `${job_id}.meta.json`);
    let extractedText = null;
    try {
      const pdf = require('pdf-parse');
      const data = await pdf(file.data);
      extractedText = data && data.text ? data.text : '';
    } catch (e) {
      console.warn('pdf-parse unavailable or parse failed', e && e.message ? e.message : e);
      // Fallback: if uploaded file appears to be plain text, attempt to use it
      try {
        const asText = file.data.toString('utf8');
        if (asText && asText.indexOf('\n') !== -1 && /\d/.test(asText)) {
          extractedText = asText;
        } else {
          extractedText = null;
        }
      } catch (e2) {
        extractedText = null;
      }
    }

    if (extractedText) {
      // save extracted text for audit/debug
      fs.writeFileSync(outTxt, extractedText, 'utf8');
      fs.writeFileSync(outMeta, JSON.stringify({ job_id, filename: file.name, mimetype: file.mimetype, size: file.size, is_text_pdf: extractedText.length > 50 }, null, 2));
      fs.appendFileSync(path.join(BACKEND_STAGING, 'product-sprint3-backend.log'), `${new Date().toISOString()} ${job_id} parsed text len=${extractedText.length}\n`);

      // Basic heuristic: split into lines and detect date+amount lines
      const lines = extractedText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const rows = [];
      const dateRe = /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/;
      const amountRe = /(-?\d{1,3}(?:[,\d]{0,3})*(?:\.\d+)?)/;
      for (const line of lines) {
        const d = line.match(dateRe);
        const a = line.match(amountRe);
        if (d && a) {
          const date = d[1];
          const amountRaw = a[1].replace(/,/g, '');
          const amount = parseFloat(amountRaw);
          const description = line.replace(d[0], '').replace(a[0], '').trim();
          rows.push({ date, description: description || '', amount: isNaN(amount) ? 0 : amount, currency: 'INR', vendor: 'pdf-import' });
        }
      }

      if (rows.length) {
        // Reuse existing import pipeline
        const appLoc = req.app && req.app.locals;
        const result = await processRows(appLoc, rows, file.name || 'upload.pdf', 'pdf-import');
        // include a small sample of rows in response for preview
        return res.json(Object.assign({}, result, { sample_rows: rows.slice(0,10) }));
      }

      // If no heuristic rows found, return extracted text preview for manual handling
      return res.json({ job_id, is_text_pdf: true, text_preview: extractedText.slice(0, 400), rows_detected: 0 });
    } else {
      // save raw buffer for debugging
      const outRaw = path.join(BACKEND_STAGING, `${job_id}.pdf`);
      fs.writeFileSync(outRaw, file.data);
      fs.writeFileSync(outMeta, JSON.stringify({ job_id, filename: file.name, mimetype: file.mimetype, size: file.size, is_text_pdf: false, note: 'pdf-parse not available or extraction failed' }, null, 2));
      fs.appendFileSync(path.join(BACKEND_STAGING, 'product-sprint3-backend.log'), `${new Date().toISOString()} ${job_id} saved raw pdf (extraction_not_available)\n`);
      return res.status(202).json({ job_id, is_text_pdf: false, note: 'extraction_not_available; saved raw for debugging' });
    }
  } catch (err) {
    console.error('imports/pdf error', err && err.message ? err.message : err);
    return res.status(500).json({ error: 'failed to parse pdf' });
  }
});


const DATA_SERVICE = process.env.DATA_SERVICE_URL || 'http://localhost:8000';
const BACKEND_STAGING = path.resolve(__dirname, '..', '..', 'staging-backend');
fs.mkdirSync(BACKEND_STAGING, { recursive: true });

// multipart handling: let express middleware handle via multer in main app; here assume raw proxy
router.post('/csv', async (req, res) => {
  try {
    // Accept JSON payload with rows (from frontend parsed CSV)
    if (req.is('application/json') && req.body && req.body.rows) {
      const rows = req.body.rows || []
      const appLoc = req.app && req.app.locals
      const result = await processRows(appLoc, rows, req.body.filename || 'upload.json', req.body.bank || req.body.vendor || null)
      return res.json(result)

      // If PG pool available, persist ingest job + ingest_rows
      if (app && app.pgPool) {
        const pool = app.pgPool
        const client = await pool.connect()
        try {
          await client.query('BEGIN')

          // ensure a user exists
          const ures = await client.query('SELECT id FROM users LIMIT 1')
          let userId = ures.rows.length ? ures.rows[0].id : null
          if (!userId) {
            const email = 'importer+demo@local'
            const pwd_hash = 'DEMO'
            const uins = await client.query('INSERT INTO users (email, password_hash) VALUES ($1,$2) RETURNING id', [email, pwd_hash])
            userId = uins.rows[0].id
          }

          // create ingest job
          const vendor = req.body.bank || req.body.vendor || null
          const filename = req.body.filename || 'upload.json'
          const file_hash = `${Date.now()}-${Math.random().toString(36).slice(2,8)}`
          const jres = await client.query(`INSERT INTO ingest_jobs (user_id, original_filename, file_hash, vendor, status, total_rows, parsed_rows, duplicate_rows, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) RETURNING id`, [userId, filename, file_hash, vendor, 'awaiting_review', rows.length, 0, 0])
          const jobId = jres.rows[0].id

          let written = 0
          let duplicates = 0
          const crypto = require('crypto')

          for (let i = 0; i < rows.length; i++) {
            const r = rows[i]
            const keyObj = { date: r.date || r.Date || null, description: r.description || r.Description || null, amount: r.amount || r.AMOUNT || r.value || null, vendor: r.vendor || r.Vendor || null }
            const row_hash = r.row_hash || crypto.createHash('sha256').update(JSON.stringify(keyObj)).digest('hex')
            const normalized = r
            const insertRes = await client.query(`INSERT INTO ingest_rows (job_id, row_index, row_hash, raw_data, normalized_data, transaction_date, description, debit, credit, currency, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()) ON CONFLICT (job_id, row_hash) DO NOTHING RETURNING id`, [jobId, i, row_hash, JSON.stringify(r), JSON.stringify(normalized), r.date || null, r.description || null, r.debit || null, r.credit || (r.amount < 0 ? Math.abs(r.amount) : null), r.currency || 'INR', 'staged'])
            if (insertRes.rowCount && insertRes.rowCount > 0) written++
            else duplicates++
          }

          await client.query('UPDATE ingest_jobs SET parsed_rows = $1, duplicate_rows = $2, status = $3, updated_at = now() WHERE id = $4', [written + duplicates, duplicates, 'awaiting_review', jobId])
          await client.query('COMMIT')
          return res.json({ job_id: jobId, rows: rows.length, written, duplicates, status: 'staged', db: true })
        } catch (e) {
          await client.query('ROLLBACK')
          console.error('db ingest failed', e && e.message ? e.message : e)
        } finally {
          client.release()
        }
      }

      // fallback to filesystem staging if no DB
      const job_id = `job-${Date.now()}-${randomUUID().slice(0,6)}`
      const out_path = path.join(BACKEND_STAGING, `${job_id}.jsonl`)
      fs.writeFileSync(out_path, rows.map(r => JSON.stringify(r)).join('\n'))
      return res.json({ job_id, rows: rows.length, status: 'staged', out_path })
    }

    // multipart handling: let express middleware handle via multer in main app; here assume raw proxy
    if (!req.files || !req.files.file) {
      return res.status(400).json({ error: 'file required', example: 'use form field "file" or JSON with rows' });
    }
    const file = req.files.file;
    // forward to data service
    const resp = await axios.post(`${DATA_SERVICE}/upload-csv`, file.data, {
      headers: {
        'Content-Type': file.mimetype || 'text/csv'
      },
      maxContentLength: 50 * 1024 * 1024,
    });
    return res.json(resp.data);
  } catch (err) {
    console.error('imports/csv error', err.message || err);
    return res.status(500).json({ error: 'failed to upload' });
  }
});

router.get('/:id', async (req, res) => {
  const id = req.params.id;
  try {
    const app = req.app && req.app.locals
    // if DB available, try ingest_jobs
    if (app && app.pgPool) {
      const pool = app.pgPool
      const client = await pool.connect()
      try {
        const j = await client.query('SELECT id, user_id, original_filename, file_hash, vendor, status, total_rows, parsed_rows, committed_rows, duplicate_rows, error_detail, created_at, updated_at FROM ingest_jobs WHERE id = $1 LIMIT 1', [id])
        if (j.rows.length) {
          const job = j.rows[0]
          const rres = await client.query('SELECT row_index, row_hash, raw_data, normalized_data, transaction_date, description, debit, credit, currency, status FROM ingest_rows WHERE job_id = $1 ORDER BY row_index ASC', [id])
          const rows = rres.rows.map(r => r.normalized_data || r.raw_data || {})
          return res.json({ job_id: id, job, rows })
        }
      } catch (e) {
        console.error('db read ingest job failed', e && e.message ? e.message : e)
      } finally {
        client.release()
      }
    }

    const localPath = path.join(BACKEND_STAGING, `${id}.jsonl`)
    if (fs.existsSync(localPath)) {
      const rows = fs.readFileSync(localPath, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
      return res.json({ job_id: id, rows })
    }
    const resp = await axios.get(`${DATA_SERVICE}/jobs/${id}`);
    return res.json(resp.data);
  } catch (err) {
    console.error('imports/get error', err.message || err);
    return res.status(404).json({ error: 'job not found' });
  }
});

// confirm: try to persist to DB if DB available; otherwise write to local staged imports
router.post('/:id/confirm', async (req, res) => {
  const id = req.params.id;
  try {
    const app = req.app && req.app.locals

    // If DB available, read ingest_rows and persist
    if (app && app.pgPool) {
      const pool = app.pgPool
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        // find job
        // If id is not a UUID, fall back to legacy staging/data-service path (staged jobs from filesystem use job-... ids)
        if (!/^[0-9a-fA-F\-]{36}$/.test(id)) {
          const localPath = path.join(BACKEND_STAGING, `${id}.jsonl`)
          if (fs.existsSync(localPath)) {
            const rows = fs.readFileSync(localPath, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
            const outPath = path.join(BACKEND_STAGING, `${id}.imported.json`)
            fs.writeFileSync(outPath, JSON.stringify({ job_id: id, rows }, null, 2))
            return res.json({ status: 'staged_local', out_path: outPath, rows: rows.length })
          }
          try {
            const resp = await axios.get(`${DATA_SERVICE}/jobs/${id}`)
            const rows = resp.data.rows || []
            const outPath = path.join(BACKEND_STAGING, `${id}.imported.json`)
            fs.writeFileSync(outPath, JSON.stringify({ job_id: id, rows }, null, 2))
            return res.json({ status: 'staged_local', out_path: outPath, rows: rows.length })
          } catch (err) {
            throw new Error('job not found')
          }
        }
        const jres = await client.query('SELECT id, user_id, account_id, vendor, status FROM ingest_jobs WHERE id = $1 LIMIT 1', [id])
        if (!jres.rows.length) throw new Error('job not found')
        const job = jres.rows[0]
        let userId = job.user_id
        if (!userId) {
          const ures = await client.query('SELECT id FROM users LIMIT 1')
          userId = ures.rows.length ? ures.rows[0].id : null
        }
        if (!userId) {
          const email = 'importer+demo@local'
          const pwd_hash = 'DEMO'
          const uins = await client.query('INSERT INTO users (email, password_hash) VALUES ($1,$2) RETURNING id', [email, pwd_hash])
          userId = uins.rows[0].id
        }

        // ensure account exists
        const ares = await client.query('SELECT id FROM accounts WHERE name = $1 AND user_id = $2 LIMIT 1', ['Imported Account', userId])
        let accountId
        if (ares.rows.length) accountId = ares.rows[0].id
        else {
          const ins = await client.query('INSERT INTO accounts (id, user_id, name, type, currency) VALUES (gen_random_uuid(), $1, $2, $3, $4) RETURNING id', [userId, 'Imported Account', 'bank', 'INR'])
          accountId = ins.rows[0].id
        }

        const rres = await client.query('SELECT id, row_hash, raw_data, normalized_data, transaction_date, description, debit, credit, currency, status, transaction_id FROM ingest_rows WHERE job_id = $1 ORDER BY row_index ASC', [id])
        let inserted = 0
        let skipped = 0
        const crypto = require('crypto')

        for (const row of rres.rows) {
          if (row.transaction_id) {
            skipped++
            continue
          }
          const raw = row.normalized_data || row.raw_data || {}
          const amountVal = Number(raw.amount || raw.debit || raw.credit || 0)
          const numeric = isNaN(amountVal) ? 0 : Math.abs(amountVal)

          // If a persisted transaction already exists for this source row hash, link and skip
          if (row.row_hash) {
            const exist = await client.query('SELECT id FROM transactions WHERE source_row_hash = $1 LIMIT 1', [row.row_hash])
            if (exist.rows.length) {
              const existingId = exist.rows[0].id
              await client.query('UPDATE ingest_rows SET transaction_id = $1, status = $2 WHERE id = $3', [existingId, 'committed', row.id])
              skipped++
              continue
            }
          }

          // insert transaction (record source_row_hash for idempotency)
          const txIns = await client.query('INSERT INTO transactions (id, user_id, type, source, occurred_at, metadata, source_row_hash, created_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, now()) RETURNING id', [userId, 'import', job.vendor || raw.vendor || 'csv', raw.transaction_date || raw.date || new Date().toISOString(), JSON.stringify({ raw }), row.row_hash || null])
          const txId = txIns.rows[0].id

          // ledger entry
          await client.query('INSERT INTO ledger_entries (id, transaction_id, account_id, amount, currency, metadata) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5)', [txId, accountId, numeric, raw.currency || 'INR', JSON.stringify({ imported_row: true })])

          // mark ingest_row as linked
          await client.query('UPDATE ingest_rows SET transaction_id = $1, status = $2 WHERE id = $3', [txId, 'committed', row.id])

          inserted++
        }

        await client.query('UPDATE ingest_jobs SET committed_rows = COALESCE(committed_rows,0) + $1, status = $2, completed_at = now(), updated_at = now() WHERE id = $3', [inserted, 'done', id])
        await client.query('COMMIT')
        return res.json({ status: 'imported', inserted, skipped })
      } catch (e) {
        await client.query('ROLLBACK')
        console.error('db confirm failed', e && e.message ? e.message : e)
        // fallback to legacy path
      } finally {
        client.release()
      }
    }

    // legacy path: ask data service for rows
    const resp = await axios.get(`${DATA_SERVICE}/jobs/${id}`);
    const rows = resp.data.rows || [];
    const outPath = path.join(BACKEND_STAGING, `${id}.imported.json`);
    fs.writeFileSync(outPath, JSON.stringify({ job_id: id, rows }, null, 2));
    return res.json({ status: 'staged_local', out_path: outPath, rows: rows.length });
  } catch (err) {
    console.error('confirm import error', err.message || err);
    return res.status(500).json({ error: 'confirm failed' });
  }
});

module.exports = router;
