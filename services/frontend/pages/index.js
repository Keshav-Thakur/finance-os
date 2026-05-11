import Head from 'next/head'
import useSWR from 'swr'
import { api, MOCK, formatINR } from '../lib/api'
import Layout from '../components/Layout'
import NetWorthCard from '../components/NetWorthCard'
import CashFlowChart from '../components/CashFlowChart'
import ExpensePieChart from '../components/ExpensePieChart'
import PortfolioCard from '../components/PortfolioCard'
import RecentTransactions from '../components/RecentTransactions'
import AccountBadges from '../components/AccountBadges'
import SavingsRateChart from '../components/SavingsRateChart'

function SummaryPill({ label, value, sub, colorClass }) {
  return (
    <div className="card px-4 py-3 flex flex-col gap-0.5">
      <p className="stat-label text-[10px]">{label}</p>
      <p className={`text-xl font-bold tabular-nums ${colorClass ?? 'text-slate-50'}`}>{value}</p>
      {sub && <p className="text-[11px] text-slate-500">{sub}</p>}
    </div>
  )
}

export default function Dashboard() {
  // Use MOCK data directly as fallback — api.js handles the try/catch internally
  const { data: netWorth, isLoading: nwLoading } = useSWR('net-worth', api.getNetWorth, {
    fallbackData: MOCK.netWorth,
    refreshInterval: 60_000,
  })
  const { data: cashFlow, isLoading: cfLoading } = useSWR('cash-flow', api.getCashFlow, {
    fallbackData: MOCK.cashFlow,
  })
  const { data: expenses, isLoading: expLoading } = useSWR('expenses', api.getExpenseCategories, {
    fallbackData: MOCK.expenseCategories,
  })
  const { data: portfolio, isLoading: pfLoading } = useSWR('portfolio', api.getPortfolio, {
    fallbackData: MOCK.portfolio,
    refreshInterval: 60_000,
  })
  const { data: accounts, isLoading: accLoading } = useSWR('accounts', api.getAccounts, {
    fallbackData: MOCK.accounts,
  })
  const { data: transactions, isLoading: txLoading } = useSWR('transactions', api.getTransactions, {
    fallbackData: MOCK.transactions,
  })
  const { data: savingsRate, isLoading: srLoading } = useSWR('savings-rate', api.getSavingsRate, {
    fallbackData: MOCK.savingsRate,
  })
  const { data: summary } = useSWR('summary', api.getSummary, {
    fallbackData: MOCK.summary,
  })

  const now = new Date()
  const greeting =
    now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <>
      <Head>
        <title>Dashboard — finance-os</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <Layout>
        <div data-testid="dashboard-page">
          {/* Page header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-xl font-bold text-slate-100">{greeting}, Ketan 👋</h1>
              <p className="text-sm text-slate-500 mt-0.5">
                {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => window.location.href = '/upload'} className="btn btn-primary">Import CSV</button>
              <span className="badge badge-gain text-[10px]">Live</span>
              <span className="text-xs text-slate-500 hidden sm:block">NSE market open</span>
            </div>
          </div>

          {/* Action Center */}
          <div data-testid="action-center" className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <div className="card p-4">
              <p className="text-sm text-slate-300 font-semibold">Action Center</p>
              <ul className="mt-3 text-sm text-slate-400 space-y-2">
                <li className="flex items-start justify-between"><span>Import your latest HDFC statement</span><span className="text-xs text-slate-500">Quick</span></li>
                <li className="flex items-start justify-between"><span>8 transactions need category review</span><span className="text-xs text-amber-400">Review</span></li>
                <li className="flex items-start justify-between"><span>3 possible duplicates detected</span><span className="text-xs text-red-400">Check</span></li>
              </ul>
            </div>

            <div className="card p-4">
              <p className="text-sm text-slate-300 font-semibold">Portfolio Snapshot</p>
              <div className="mt-3">
                <PortfolioCard data={portfolio} loading={pfLoading} />
              </div>
            </div>

            <div className="card p-4">
              <p className="text-sm text-slate-300 font-semibold">Accounts Summary</p>
              <div className="mt-3">
                <AccountBadges accounts={accounts} loading={accLoading} />
              </div>
            </div>
          </div>

          {/* Summary pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <SummaryPill
              label="Monthly Income"
              value={formatINR(summary?.totalIncome ?? 0, { compact: true })}
              sub={summary?.month}
              colorClass="text-emerald-400"
            />
            <SummaryPill
              label="Monthly Expenses"
              value={formatINR(summary?.totalExpenses ?? 0, { compact: true })}
              sub="65 transactions"
              colorClass="text-red-400"
            />
            <SummaryPill
              label="Invested (MoM)"
              value={formatINR(summary?.totalInvested ?? 0, { compact: true })}
              sub="2 SIPs + trades"
              colorClass="text-indigo-400"
            />
            <SummaryPill
              label="Savings Rate"
              value={`${summary?.savingsRate ?? 0}%`}
              sub="of gross income"
              colorClass="text-amber-400"
            />
          </div>

          {/* Main grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Net Worth — spans 2 cols */}
            <NetWorthCard data={netWorth} loading={nwLoading} />

            {/* Accounts — spans 2 cols */}
            <div className="col-span-1 md:col-span-2 xl:col-span-2">
              <AccountBadges accounts={accounts} loading={accLoading} />
            </div>

            {/* Cash flow — spans 2 cols */}
            <div className="col-span-1 md:col-span-2 xl:col-span-2">
              <CashFlowChart data={cashFlow} loading={cfLoading} />
            </div>

            {/* Expense pie — spans 2 cols */}
            <div className="col-span-1 md:col-span-2 xl:col-span-2">
              <ExpensePieChart data={expenses} loading={expLoading} />
            </div>

            {/* Portfolio — spans 2 cols */}
            <div className="col-span-1 md:col-span-2 xl:col-span-2">
              <PortfolioCard data={portfolio} loading={pfLoading} />
            </div>

            {/* Savings rate — spans 2 cols */}
            <div className="col-span-1 md:col-span-2 xl:col-span-2">
              <SavingsRateChart data={savingsRate} loading={srLoading} />
            </div>

            {/* Recent transactions — spans full width */}
            <div className="col-span-1 md:col-span-2 xl:col-span-4">
              <RecentTransactions
                transactions={transactions}
                limit={8}
                loading={txLoading}
              />
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-slate-700 mt-8">
            finance-os · Data refreshes every 60s · Prices from NSE/BSE
          </p>
        </div>
      </Layout>
    </>
  )
}
