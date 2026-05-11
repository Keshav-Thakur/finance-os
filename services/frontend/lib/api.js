/**
 * API client for finance-os frontend.
 * Tries to fetch from the backend; falls back to rich mock data
 * so the UI is fully functional before the backend is wired up.
 */
import axios from 'axios'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'

const client = axios.create({
  baseURL: API_BASE,
  timeout: 5000,
})

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']

export const MOCK = {
  netWorth: {
    current: 4_82_350,
    previousMonth: 4_61_200,
    change: 21_150,
    changePct: 4.58,
    sparkline: [
      310000, 325000, 341000, 358000, 362000, 375000,
      389000, 401000, 415000, 438000, 461200, 482350,
    ],
  },

  cashFlow: MONTHS.map((month, i) => ({
    month,
    income: 150000 + Math.round(Math.random() * 20000 - 10000),
    expenses: 72000 + Math.round(Math.random() * 15000 - 5000),
  })).map((d) => ({ ...d, savings: d.income - d.expenses })),

  expenseCategories: [
    { name: 'Rent & Utilities', value: 28000, color: '#6366f1' },
    { name: 'Food & Dining', value: 12400, color: '#8b5cf6' },
    { name: 'Transport', value: 5200, color: '#ec4899' },
    { name: 'Entertainment', value: 3800, color: '#f59e0b' },
    { name: 'Health', value: 2600, color: '#10b981' },
    { name: 'Shopping', value: 7800, color: '#06b6d4' },
    { name: 'Subscriptions', value: 1850, color: '#84cc16' },
    { name: 'Others', value: 4200, color: '#64748b' },
  ],

  portfolio: {
    totalValue: 3_12_840,
    dayChange: 4_218,
    dayChangePct: 1.37,
    holdings: [
      { symbol: 'TCS', name: 'Tata Consultancy Services', qty: 12, avgPrice: 3450, cmp: 3872, exchange: 'NSE', type: 'stock' },
      { symbol: 'INFY', name: 'Infosys Ltd', qty: 30, avgPrice: 1420, cmp: 1548, exchange: 'NSE', type: 'stock' },
      { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', qty: 25, avgPrice: 1580, cmp: 1623, exchange: 'NSE', type: 'stock' },
      { symbol: 'RELIANCE', name: 'Reliance Industries', qty: 10, avgPrice: 2680, cmp: 2912, exchange: 'NSE', type: 'stock' },
      { symbol: 'WIPRO', name: 'Wipro Ltd', qty: 50, avgPrice: 420, cmp: 468, exchange: 'NSE', type: 'stock' },
      { symbol: 'NIFTY50-IDX', name: 'Mirae Asset Nifty 50 ETF', qty: 185.432, avgPrice: 200, cmp: 231.5, exchange: 'NSE', type: 'mf' },
      { symbol: 'AXIS-BLUECHIP', name: 'Axis Bluechip Fund', qty: 220.18, avgPrice: 55, cmp: 71.2, exchange: 'BSE', type: 'mf' },
      { symbol: 'PPFAS-FLEX', name: 'Parag Parikh Flexi Cap Fund', qty: 90.6, avgPrice: 68, cmp: 89.3, exchange: 'BSE', type: 'mf' },
    ].map((h) => ({
      ...h,
      currentValue: h.qty * h.cmp,
      invested: h.qty * h.avgPrice,
      pnl: h.qty * (h.cmp - h.avgPrice),
      pnlPct: ((h.cmp - h.avgPrice) / h.avgPrice) * 100,
    })),
    allocationByType: [
      { name: 'Stocks', value: 198340, color: '#6366f1' },
      { name: 'Mutual Funds', value: 114500, color: '#8b5cf6' },
    ],
    performanceSeries: MONTHS.map((month, i) => ({
      month,
      value: 220000 + i * 8500 + Math.round(Math.random() * 5000),
    })),
  },

  accounts: [
    { id: 'a1', name: 'HDFC Savings', type: 'savings', bank: 'HDFC', balance: 84_320, lastSync: '2 min ago', color: '#ef4444' },
    { id: 'a2', name: 'SBI Salary', type: 'salary', bank: 'SBI', balance: 52_180, lastSync: '5 min ago', color: '#1d4ed8' },
    { id: 'a3', name: 'ICICI Emergency', type: 'savings', bank: 'ICICI', balance: 1_20_000, lastSync: '1 hr ago', color: '#d97706' },
    { id: 'a4', name: 'Zerodha', type: 'brokerage', bank: 'Zerodha', balance: 3_12_840, lastSync: '10 min ago', color: '#16a34a' },
    { id: 'a5', name: 'Groww MF', type: 'mf', bank: 'Groww', balance: 97_010, lastSync: '30 min ago', color: '#7c3aed' },
  ],

  transactions: [
    { id: 't1', date: '2024-06-14', description: 'Swiggy Order', category: 'Food & Dining', amount: -648, account: 'HDFC Savings', type: 'debit' },
    { id: 't2', date: '2024-06-14', description: 'Salary Credit - Accenture', category: 'Income', amount: 150000, account: 'SBI Salary', type: 'credit' },
    { id: 't3', date: '2024-06-13', description: 'Electricity Bill - BESCOM', category: 'Rent & Utilities', amount: -2340, account: 'HDFC Savings', type: 'debit' },
    { id: 't4', date: '2024-06-13', description: 'Ola Ride to Office', category: 'Transport', amount: -186, account: 'HDFC Savings', type: 'debit' },
    { id: 't5', date: '2024-06-12', description: 'Amazon - Kindle Books', category: 'Shopping', amount: -1200, account: 'HDFC Savings', type: 'debit' },
    { id: 't6', date: '2024-06-12', description: 'Zepto Grocery', category: 'Food & Dining', amount: -1840, account: 'HDFC Savings', type: 'debit' },
    { id: 't7', date: '2024-06-11', description: 'Netflix Subscription', category: 'Subscriptions', amount: -499, account: 'HDFC Savings', type: 'debit' },
    { id: 't8', date: '2024-06-11', description: 'Apollo Pharmacy', category: 'Health', amount: -840, account: 'ICICI Emergency', type: 'debit' },
    { id: 't9', date: '2024-06-10', description: 'SIP - Parag Parikh Flexi Cap', category: 'Investment', amount: -10000, account: 'SBI Salary', type: 'debit' },
    { id: 't10', date: '2024-06-10', description: 'House Rent', category: 'Rent & Utilities', amount: -22000, account: 'HDFC Savings', type: 'debit' },
    { id: 't11', date: '2024-06-09', description: 'BookMyShow - Movie', category: 'Entertainment', amount: -680, account: 'HDFC Savings', type: 'debit' },
    { id: 't12', date: '2024-06-08', description: 'Freelance Payment', category: 'Income', amount: 25000, account: 'HDFC Savings', type: 'credit' },
    { id: 't13', date: '2024-06-08', description: 'Zomato Gold Subscription', category: 'Subscriptions', amount: -299, account: 'HDFC Savings', type: 'debit' },
    { id: 't14', date: '2024-06-07', description: 'Petrol - Indian Oil', category: 'Transport', amount: -2500, account: 'HDFC Savings', type: 'debit' },
    { id: 't15', date: '2024-06-07', description: 'Gym Membership', category: 'Health', amount: -1500, account: 'HDFC Savings', type: 'debit' },
    { id: 't16', date: '2024-06-06', description: 'Myntra Sale Purchase', category: 'Shopping', amount: -3200, account: 'HDFC Savings', type: 'debit' },
    { id: 't17', date: '2024-06-05', description: 'SIP - Axis Bluechip Fund', category: 'Investment', amount: -5000, account: 'SBI Salary', type: 'debit' },
    { id: 't18', date: '2024-06-05', description: 'Restaurant - Truffles', category: 'Food & Dining', amount: -1240, account: 'HDFC Savings', type: 'debit' },
    { id: 't19', date: '2024-06-04', description: 'Jio Recharge', category: 'Subscriptions', amount: -299, account: 'HDFC Savings', type: 'debit' },
    { id: 't20', date: '2024-06-03', description: 'Dividend - TCS', category: 'Income', amount: 1440, account: 'Zerodha', type: 'credit' },
  ],

  savingsRate: MONTHS.map((month, i) => ({
    month,
    rate: 38 + i * 0.8 + Math.round(Math.random() * 6 - 3),
  })),

  summary: {
    month: 'June 2024',
    totalIncome: 1_76_440,
    totalExpenses: 72_865,
    totalInvested: 15_000,
    savingsRate: 47.2,
  },
}

// ─── API helpers ──────────────────────────────────────────────────────────────

async function safeFetch(path, mockKey) {
  try {
    const res = await client.get(path)
    return res.data
  } catch {
    // Backend not yet available — return mock data
    const keys = mockKey.split('.')
    return keys.reduce((obj, k) => obj?.[k], MOCK)
  }
}

export const api = {
  getNetWorth: () => safeFetch('/api/v1/net-worth', 'netWorth'),
  getCashFlow: () => safeFetch('/api/v1/cash-flow', 'cashFlow'),
  getExpenseCategories: () => safeFetch('/api/v1/expenses/categories', 'expenseCategories'),
  getPortfolio: () => safeFetch('/api/v1/portfolio', 'portfolio'),
  getAccounts: () => safeFetch('/api/v1/accounts', 'accounts'),
  getTransactions: (params = {}) => safeFetch('/api/v1/transactions', 'transactions'),
  getSavingsRate: () => safeFetch('/api/v1/savings-rate', 'savingsRate'),
  getSummary: () => safeFetch('/api/v1/summary', 'summary'),
  // Upload CSV: try data service '/upload-csv' first (E2E tests intercept this), then backend '/api/v1/imports/csv'
  uploadCsv: async (formData) => {
    const dataServiceUrl = (process.env.NEXT_PUBLIC_DATA_URL || API_BASE) + '/upload-csv'
    try {
      const res = await axios.post(dataServiceUrl, JSON.stringify(formData), { headers: { 'Content-Type': 'application/json' } })
      return res.data
    } catch (err) {
      // fallback to backend imports endpoint
      const res2 = await client.post('/api/v1/imports/csv', JSON.stringify(formData), { headers: { 'Content-Type': 'application/json' } })
      return res2.data
    }
  },


}

// ─── Currency formatter ───────────────────────────────────────────────────────

export function formatINR(amount, opts = {}) {
  const { compact = false, decimals = 0 } = opts
  const abs = Math.abs(amount)

  if (compact) {
    if (abs >= 1_00_00_000) return `₹${(amount / 1_00_00_000).toFixed(2)}Cr`
    if (abs >= 1_00_000) return `₹${(amount / 1_00_000).toFixed(2)}L`
    if (abs >= 1_000) return `₹${(amount / 1_000).toFixed(1)}K`
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount)
}

export function formatPct(value, showSign = true) {
  const sign = showSign && value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

export default api
