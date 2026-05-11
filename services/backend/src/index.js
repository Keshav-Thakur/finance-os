const express = require('express');
const fileUpload = require('express-fileupload');
const { Pool } = require('pg');
const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());
app.use(fileUpload({ limits: { fileSize: 50 * 1024 * 1024 } }));

// initialize PG pool if DATABASE_URL provided
if (process.env.DATABASE_URL) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  app.locals.pgPool = pool;
  console.log('PG pool initialized');
}

// Auth routes
const authRouter = require('./auth');
app.use('/api/v1/auth', authRouter);


// ─── CORS (allow frontend dev server) ────────────────────────────────────────
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

// Mount new modular routes
const importsRouter = require('./imports');
app.use('/api/v1/imports', importsRouter);

const transactionsRouter = require('./transactions');
app.use('/api/v1/transactions', transactionsRouter);

// Keep existing mock endpoints for dashboard, accounts etc.
app.get('/api/v1/net-worth', (_req, res) => {
  res.json({
    current: 2_650_000,
    previousMonth: 2_420_000,
    change: 230_000,
    changePct: 9.5,
    sparkline: [1_800_000, 1_920_000, 2_050_000, 2_100_000,
                2_180_000, 2_260_000, 2_300_000, 2_350_000,
                2_420_000, 2_500_000, 2_580_000, 2_650_000],
    asOf: new Date().toISOString(),
  });
});

app.get('/api/v1/cash-flow', (_req, res) => {
  const months = ['Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun'];
  res.json(months.map(m => ({ month: m, income:   Math.floor(95_000 + Math.random() * 20_000), expenses: Math.floor(55_000 + Math.random() * 15_000), })));
});

app.get('/api/v1/expenses/categories', (_req, res) => {
  res.json([
    { name: 'Housing', value: 18_000 },
    { name: 'Food',    value: 12_500 },
    { name: 'Travel',  value: 8_200  },
    { name: 'Shopping',value: 6_400  },
    { name: 'Utilities',value: 3_800 },
    { name: 'Health',  value: 2_900  },
    { name: 'Other',   value: 4_100  },
  ]);
});

app.get('/api/v1/portfolio', (_req, res) => {
  res.json({
    totalValue: 1_850_000,
    dayChange: 23_400,
    dayChangePct: 1.28,
    holdings: [
      { symbol:'RELIANCE', name:'Reliance Industries', qty:20, avgPrice:2_850, currentPrice:3_120, value:62_400, gain:5_400, gainPct:9.47 },
      { symbol:'INFY',     name:'Infosys',             qty:50, avgPrice:1_420, currentPrice:1_590, value:79_500, gain:8_500, gainPct:11.97 },
      { symbol:'HDFCBANK', name:'HDFC Bank',            qty:30, avgPrice:1_580, currentPrice:1_640, value:49_200, gain:1_800, gainPct:3.80 },
      { symbol:'TCS',      name:'TCS',                  qty:10, avgPrice:3_900, currentPrice:4_210, value:42_100, gain:3_100, gainPct:7.95 },
    ],
  });
});

app.get('/api/v1/accounts', (_req, res) => {
  res.json([
    { id:'acc1', name:'HDFC Savings',  type:'savings',  balance:185_000, currency:'INR' },
    { id:'acc2', name:'ICICI Current', type:'current',  balance:42_500,  currency:'INR' },
    { id:'acc3', name:'Zerodha',       type:'brokerage',balance:1_850_000,currency:'INR' },
  ]);
});

// Savings rate
app.get('/api/v1/savings-rate', (_req, res) => {
  const months = ['Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun'];
  res.json(months.map(m => ({ month: m, rate: Math.floor(32 + Math.random() * 18) })));
});

// Dashboard: return recent persisted transactions when DB available, otherwise 404
app.get('/api/v1/dashboard', async (req, res) => {
  const appLocals = req.app && req.app.locals;
  if (appLocals && appLocals.pgPool) {
    const client = await appLocals.pgPool.connect();
    try {
      const q = `SELECT t.id, t.occurred_at, le.amount, le.currency, a.name AS account
                 FROM transactions t
                 LEFT JOIN ledger_entries le ON le.transaction_id = t.id
                 LEFT JOIN accounts a ON a.id = le.account_id
                 ORDER BY t.created_at DESC LIMIT 10`;
      const r = await client.query(q);
      return res.json({ rows: r.rows });
    } catch (e) {
      console.error('dashboard error', e && e.message ? e.message : e);
      return res.status(500).json({ error: 'dashboard failed' });
    } finally {
      client.release();
    }
  }
  return res.status(404).send('Not implemented');
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`finance-os backend running on :${PORT}`));
}

module.exports = app;
