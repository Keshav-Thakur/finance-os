const express = require('express');
const router = express.Router();

// GET /api/v1/transactions
router.get('/', async (req, res) => {
  const app = req.app.locals;
  if (app && app.pgPool) {
    try {
      const pool = app.pgPool;
      const result = await pool.query('SELECT t.id, t.occurred_at, t.metadata, l.amount, l.currency, a.name as account_name FROM transactions t LEFT JOIN ledger_entries l ON l.transaction_id = t.id LEFT JOIN accounts a ON a.id = l.account_id ORDER BY t.occurred_at DESC LIMIT 200');
      const rows = result.rows.map(r => ({ id: r.id, occurred_at: r.occurred_at, amount: r.amount, currency: r.currency, account: r.account_name, metadata: r.metadata }));
      return res.json({ count: rows.length, rows });
    } catch (err) {
      console.error('transactions query failed', err.message || err);
      return res.status(500).json({ error: 'failed' });
    }
  }
  // fallback: read staged imports
  const fs = require('fs');
  const path = require('path');
  const ST = path.resolve(__dirname, '..', '..', 'staging-backend');
  if (!fs.existsSync(ST)) return res.json({ count: 0, rows: [] });
  const files = fs.readdirSync(ST).filter(f => f.endsWith('.imported.json'));
  const rows = [];
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(ST, f), 'utf8'));
    for (const r of d.rows || []) {
      rows.push({ id: r.transaction_id || null, occurred_at: r.occurred_at || null, amount: r.amount || null, currency: 'INR', account: 'Imported Account', metadata: r });
    }
  }
  return res.json({ count: rows.length, rows });
});

module.exports = router;
