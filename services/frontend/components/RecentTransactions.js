import { formatINR } from '../lib/api'
import clsx from 'clsx'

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
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

/**
 * RecentTransactions — last N transactions with icon, category, and amount.
 * Props:
 *   transactions: Array<{ id, date, description, category, amount, account, type }>
 *   limit: number (default 10)
 *   loading: boolean
 *   showViewAll: boolean
 */
export default function RecentTransactions({ transactions, limit = 10, loading, showViewAll = true }) {
  const items = transactions?.slice(0, limit) ?? []

  if (loading) {
    return (
      <div className="card p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-36 bg-slate-700 rounded" />
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-9 h-9 bg-slate-700 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 bg-slate-700 rounded w-3/4" />
                <div className="h-2.5 bg-slate-700/60 rounded w-1/2" />
              </div>
              <div className="h-3 bg-slate-700 rounded w-16" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="card p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">Recent Transactions</h2>
        {showViewAll && (
          <a href="/transactions" className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
            View all →
          </a>
        )}
      </div>

      <div className="space-y-0.5">
        {items.map((tx) => {
          const isCredit = tx.type === 'credit'
          const icon = CATEGORY_ICONS[tx.category] ?? '📦'
          const colorClass = CATEGORY_COLORS[tx.category] ?? CATEGORY_COLORS.Others

          return (
            <div
              key={tx.id}
              className="flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-lg hover:bg-slate-700/20 transition-colors group"
            >
              {/* Icon */}
              <div className={clsx('w-9 h-9 rounded-lg flex items-center justify-center text-base flex-shrink-0', colorClass)}>
                {icon}
              </div>

              {/* Description */}
              <div className="flex-1 min-w-0">
                <p className="text-sm text-slate-200 truncate font-medium">{tx.description}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] text-slate-500">{formatDate(tx.date)}</span>
                  <span className="text-slate-700">·</span>
                  <span className={clsx('text-[10px] px-1.5 py-0.5 rounded-full', colorClass, 'bg-transparent border border-current/20')}>
                    {tx.category}
                  </span>
                </div>
              </div>

              {/* Amount */}
              <div className="text-right flex-shrink-0">
                <p className={clsx('text-sm font-semibold tabular-nums', isCredit ? 'text-emerald-400' : 'text-slate-200')}>
                  {isCredit ? '+' : '−'}{formatINR(Math.abs(tx.amount))}
                </p>
                <p className="text-[10px] text-slate-600 truncate max-w-[80px]">{tx.account}</p>
              </div>
            </div>
          )
        })}
      </div>

      {items.length === 0 && (
        <p className="text-sm text-slate-500 text-center py-6">No transactions yet</p>
      )}
    </div>
  )
}
