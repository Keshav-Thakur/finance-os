/**
 * finance-os backend — Express API
 * Serves: accounts, transactions, ledger, portfolio, net-worth
 * Port: 4000 (to avoid conflicts with Next.js on 3000)
 */
const express = require('express');
const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());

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

// ─── Routes (stubs — each returns mock data until DB is wired) ────────────────

// Net worth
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

// Cash flow
app.get('/api/v1/cash-flow', (_req, res) => {
  const months = ['Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun'];
  res.json(months.map(m => ({
    month: m,
    income:   Math.floor(95_000 + Math.random() * 20_000),
    expenses: Math.floor(55_000 + Math.random() * 15_000),
  })));
});

// Expense categories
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

// Portfolio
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

// Accounts
app.get('/api/v1/accounts', (_req, res) => {
  res.json([
    { id:'acc1', name:'HDFC Savings',  type:'savings',  balance:185_000, currency:'INR' },
    { id:'acc2', name:'ICICI Current', type:'current',  balance:42_500,  currency:'INR' },
    { id:'acc3', name:'Zerodha',       type:'brokerage',balance:1_850_000,currency:'INR' },
  ]);
});

// Transactions
app.get('/api/v1/transactions', (_req, res) => {
  res.json([
    { id:'t1', date:'2026-05-02', description:'Swiggy', category:'Food',     amount:-450,   account:'HDFC Savings'  },
    { id:'t2', date:'2026-05-02', description:'Salary', category:'Income',   amount:95_000,  account:'HDFC Savings'  },
    { id:'t3', date:'2026-05-01', description:'Zomato', category:'Food',     amount:-380,   account:'HDFC Savings'  },
    { id:'t4', date:'2026-04-30', description:'Rent',   category:'Housing',  amount:-18_000, account:'HDFC Savings'  },
    { id:'t5', date:'2026-04-29', description:'Amazon', category:'Shopping', amount:-2_340,  account:'ICICI Current' },
    { id:'t6', date:'2026-04-28', description:'Ola',    category:'Travel',   amount:-220,   account:'HDFC Savings'  },
    { id:'t7', date:'2026-04-27', description:'Netflix',category:'Utilities',amount:-649,   account:'ICICI Current' },
  ]);
});

// Savings rate
app.get('/api/v1/savings-rate', (_req, res) => {
  const months = ['Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun'];
  res.json(months.map(m => ({ month: m, rate: Math.floor(32 + Math.random() * 18) })));
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`finance-os backend running on :${PORT}`));
}

module.exports = app;
