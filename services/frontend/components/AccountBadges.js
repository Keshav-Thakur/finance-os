import { formatINR } from '../lib/api'
import clsx from 'clsx'

const BANK_COLORS = {
  HDFC: { bg: 'bg-red-500/15', text: 'text-red-400', dot: '#ef4444' },
  SBI: { bg: 'bg-blue-500/15', text: 'text-blue-400', dot: '#3b82f6' },
  ICICI: { bg: 'bg-amber-500/15', text: 'text-amber-400', dot: '#f59e0b' },
  Zerodha: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', dot: '#10b981' },
  Groww: { bg: 'bg-purple-500/15', text: 'text-purple-400', dot: '#8b5cf6' },
}

const TYPE_LABELS = {
  savings: 'Savings',
  salary: 'Salary',
  brokerage: 'Brokerage',
  mf: 'Mutual Funds',
  current: 'Current',
}

/**
 * AccountBadges — compact list of bank/investment account balance cards.
 * Props:
 *   accounts: Array<{ id, name, type, bank, balance, lastSync }>
 *   loading: boolean
 */
export default function AccountBadges({ accounts, loading }) {
  const totalCash = accounts
    ?.filter((a) => ['savings', 'salary', 'current'].includes(a.type))
    .reduce((s, a) => s + a.balance, 0) ?? 0

  if (loading) {
    return (
      <div className="card p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-28 bg-slate-700 rounded" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-slate-700/40 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="card p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">Accounts</h2>
        <span className="text-xs text-slate-500">
          Cash: <span className="text-slate-300 font-medium">{formatINR(totalCash, { compact: true })}</span>
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3">
        {accounts?.map((account) => {
          const colors = BANK_COLORS[account.bank] ?? { bg: 'bg-slate-700/40', text: 'text-slate-300', dot: '#64748b' }
          return (
            <div
              key={account.id}
              className={clsx(
                'rounded-xl p-3 border border-slate-700/40 flex flex-col gap-2',
                'hover:border-slate-600 transition-all duration-150 cursor-default',
                colors.bg
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: colors.dot }}
                  />
                  <span className={clsx('text-xs font-semibold', colors.text)}>{account.bank}</span>
                </div>
                <span className="text-[9px] text-slate-600 badge-neutral px-1.5 py-0.5 rounded-full bg-slate-800/60">
                  {TYPE_LABELS[account.type] ?? account.type}
                </span>
              </div>

              <div>
                <p className="text-xs text-slate-400 truncate">{account.name}</p>
                <p className={clsx('text-base font-bold tabular-nums mt-0.5', colors.text)}>
                  {formatINR(account.balance, { compact: true })}
                </p>
              </div>

              <p className="text-[10px] text-slate-600">Updated {account.lastSync}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
