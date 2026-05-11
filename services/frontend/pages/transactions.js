import { useState, useMemo } from 'react'
import Head from 'next/head'
import useSWR from 'swr'
import { api, MOCK, formatINR } from '../lib/api'
import Layout from '../components/Layout'
import clsx from 'clsx'

const ALL_CATEGORIES = [
  'All',
  'Food & Dining',
  'Transport',
  'Entertainment',
  'Health',
  'Shopping',
  'Subscriptions',
  'Rent & Utilities',
  'Investment',
  'Income',
  'Others',
]

const TYPE_OPTIONS = ['All', 'credit', 'debit']

const CATEGORY_ICONS = {
  'Food & Dining': '🍽️',
  Transport: '🚗',
  Entertainment: '🎬',
  Health: '💊',
  Shopping: '🛍️',
  Subscriptions: '📱',
  'Rent & Utilities': '🏠',
  Investment: '📈',
  Income: '💰',
  Others: '📦',
}

const CATEGORY_COLORS = {
  'Food & Dining': 'bg-orange-500/15 text-orange-400',
  Transport: 'bg-blue-500/15 text-blue-400',
  Entertainment: 'bg-pink-500/15 text-pink-400',
  Health: 'bg-green-500/15 text-green-400',
  Shopping: 'bg-cyan-500/15 text-cyan-400',
  Subscriptions: 'bg-lime-500/15 text-lime-400',
  'Rent & Utilities': 'bg-indigo-500/15 text-indigo-400',
  Investment: 'bg-purple-500/15 text-purple-400',
  Income: 'bg-emerald-500/15 text-emerald-400',
  Others: 'bg-slate-600/40 text-slate-400',
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function TransactionsPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [txType, setTxType] = useState('All')
  const [sortBy, setSortBy] = useState('date-desc')

  const { data: transactions, isLoading, error } = useSWR('transactions', api.getTransactions, {
    fallbackData: MOCK.transactions,
  })

  const filtered = useMemo(() => {
    let list = [...(transactions ?? [])]

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (t) =>
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.account.toLowerCase().includes(q)
      )
    }
    if (category !== 'All') list = list.filter((t) => t.category === category)
    if (txType !== 'All') list = list.filter((t) => t.type === txType)

    list.sort((a, b) => {
      switch (sortBy) {
        case 'date-asc': return new Date(a.date) - new Date(b.date)
        case 'date-desc': return new Date(b.date) - new Date(a.date)
        case 'amount-asc': return Math.abs(a.amount) - Math.abs(b.amount)
        case 'amount-desc': return Math.abs(b.amount) - Math.abs(a.amount)
        default: return 0
      }
    })

    return list
  }, [transactions, search, category, txType, sortBy])

  const totalCredit = filtered.filter((t) => t.type === 'credit').reduce((s, t) => s + t.amount, 0)
  const totalDebit = filtered.filter((t) => t.type === 'debit').reduce((s, t) => s + Math.abs(t.amount), 0)

  return (
    <>
      <Head>
        <title>Transactions — finance-os</title>
      </Head>
      <Layout>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-100">Transactions</h1>
            <p className="text-sm text-slate-500 mt-0.5">{filtered.length} entries</p>
          </div>
          <button className="btn-primary">
            + Upload CSV
          </button>
        </div>

        {/* Summary row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
          <div className="card px-4 py-3">
            <p className="stat-label text-[10px]">Total Credits</p>
            <p className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
              +{formatINR(totalCredit, { compact: true })}
            </p>
          </div>
          <div className="card px-4 py-3">
            <p className="stat-label text-[10px]">Total Debits</p>
            <p className="text-lg font-bold text-red-400 tabular-nums mt-0.5">
              −{formatINR(totalDebit, { compact: true })}
            </p>
          </div>
          <div className="card px-4 py-3 col-span-2 sm:col-span-1">
            <p className="stat-label text-[10px]">Net</p>
            <p className={clsx(
              'text-lg font-bold tabular-nums mt-0.5',
              totalCredit - totalDebit >= 0 ? 'text-emerald-400' : 'text-red-400'
            )}>
              {formatINR(totalCredit - totalDebit, { compact: true })}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="card p-4 mb-4">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search */}
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search transactions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field"
              />
            </div>

            {/* Type filter */}
            <select
              value={txType}
              onChange={(e) => setTxType(e.target.value)}
              className="input-field sm:w-36"
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>{t === 'All' ? 'All Types' : t === 'credit' ? 'Credits' : 'Debits'}</option>
              ))}
            </select>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-field sm:w-44"
            >
              <option value="date-desc">Date: Newest</option>
              <option value="date-asc">Date: Oldest</option>
              <option value="amount-desc">Amount: High to Low</option>
              <option value="amount-asc">Amount: Low to High</option>
            </select>
          </div>

          {/* Category pills */}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {ALL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={clsx(
                  'text-xs px-2.5 py-1 rounded-full border transition-colors duration-150',
                  category === cat
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300'
                )}
              >
                {cat !== 'All' && <span className="mr-1">{CATEGORY_ICONS[cat]}</span>}
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Transactions table */}
        <div className="card overflow-hidden">
          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Description</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Account</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Amount</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  [...Array(8)].map((_, i) => (
                    <tr key={i} className="border-b border-slate-700/30">
                      {[...Array(5)].map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-3 bg-slate-700/60 rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : filtered.map((tx, idx) => {
                  const isCredit = tx.type === 'credit'
                  const colorClass = CATEGORY_COLORS[tx.category] ?? CATEGORY_COLORS.Others
                  return (
                    <tr
                      key={tx.id}
                      className={clsx(
                        'border-b border-slate-700/30 hover:bg-slate-700/20 transition-colors',
                        idx % 2 === 0 ? '' : 'bg-slate-800/20'
                      )}
                    >
                      <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{formatDate(tx.date)}</td>
                      <td className="px-4 py-3 text-slate-200 font-medium max-w-[200px] truncate">{tx.description}</td>
                      <td className="px-4 py-3">
                        <span className={clsx('badge text-[10px]', colorClass)}>
                          {CATEGORY_ICONS[tx.category]} {tx.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-xs">{tx.account}</td>
                      <td className={clsx(
                        'px-4 py-3 text-right font-semibold tabular-nums',
                        isCredit ? 'text-emerald-400' : 'text-slate-200'
                      )}>
                        {isCredit ? '+' : '−'}{formatINR(Math.abs(tx.amount))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <div className="sm:hidden divide-y divide-slate-700/40">
            {filtered.map((tx) => {
              const isCredit = tx.type === 'credit'
              const colorClass = CATEGORY_COLORS[tx.category] ?? CATEGORY_COLORS.Others
              return (
                <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
                  <div className={clsx('w-9 h-9 rounded-lg flex items-center justify-center text-base flex-shrink-0', colorClass)}>
                    {CATEGORY_ICONS[tx.category] ?? '📦'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 truncate font-medium">{tx.description}</p>
                    <p className="text-xs text-slate-500">{formatDate(tx.date)} · {tx.account}</p>
                  </div>
                  <p className={clsx('text-sm font-semibold tabular-nums flex-shrink-0', isCredit ? 'text-emerald-400' : 'text-slate-200')}>
                    {isCredit ? '+' : '−'}{formatINR(Math.abs(tx.amount))}
                  </p>
                </div>
              )
            })}
          </div>

          {filtered.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-slate-500 text-sm">No transactions found</p>
              <button
                onClick={() => { setSearch(''); setCategory('All'); setTxType('All') }}
                className="text-xs text-indigo-400 hover:text-indigo-300 mt-2"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </Layout>
    </>
  )
}
