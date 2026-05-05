import { useState } from 'react'
import { formatINR, formatPct } from '../lib/api'
import clsx from 'clsx'

const TYPE_LABELS = { stock: 'EQ', mf: 'MF' }
const TYPE_COLORS = { stock: 'bg-indigo-500/20 text-indigo-400', mf: 'bg-purple-500/20 text-purple-400' }

function HoldingRow({ h, expanded }) {
  const isGain = h.pnl >= 0
  return (
    <div className="flex items-center justify-between py-2.5 hover:bg-slate-700/20 rounded-lg px-2 -mx-2 transition-colors">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className={clsx('text-[10px] font-bold px-1.5 py-0.5 rounded', TYPE_COLORS[h.type])}>
          {TYPE_LABELS[h.type]}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-200 truncate">{h.symbol}</p>
          {expanded && (
            <p className="text-[11px] text-slate-500 truncate">{h.name}</p>
          )}
        </div>
      </div>
      <div className="text-right flex-shrink-0 ml-3">
        <p className="text-sm font-semibold text-slate-200 tabular-nums">
          {formatINR(h.currentValue, { compact: true })}
        </p>
        <p className={clsx('text-xs tabular-nums', isGain ? 'text-emerald-400' : 'text-red-400')}>
          {isGain ? '+' : ''}{formatINR(h.pnl, { compact: true })} ({formatPct(h.pnlPct)})
        </p>
      </div>
    </div>
  )
}

/**
 * PortfolioCard — portfolio total value, daily P&L, and holdings list.
 * Props:
 *   data: { totalValue, dayChange, dayChangePct, holdings: [...], allocationByType }
 *   loading: boolean
 */
export default function PortfolioCard({ data, loading }) {
  const [showAll, setShowAll] = useState(false)
  const isDayGain = (data?.dayChange ?? 0) >= 0

  if (loading) {
    return (
      <div className="card p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-28 bg-slate-700 rounded" />
          <div className="h-8 w-40 bg-slate-700 rounded" />
          <div className="space-y-2 mt-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-10 bg-slate-700/40 rounded" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  const visibleHoldings = showAll ? data?.holdings : data?.holdings?.slice(0, 5)
  const totalInvested = data?.holdings?.reduce((s, h) => s + h.invested, 0) ?? 0
  const totalPnl = (data?.totalValue ?? 0) - totalInvested
  const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0

  return (
    <div className="card p-6 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="stat-label">Portfolio Value</p>
          <p className="text-2xl font-bold text-slate-50 tabular-nums mt-1">
            {formatINR(data?.totalValue ?? 0, { compact: true })}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {formatINR(data?.totalValue ?? 0)}
          </p>
        </div>
        <div className="text-right">
          <span className={clsx('badge text-xs', isDayGain ? 'badge-gain' : 'badge-loss')}>
            {isDayGain ? '▲' : '▼'} Today {formatPct(Math.abs(data?.dayChangePct ?? 0), false)}
          </span>
          <p className={clsx('text-xs mt-1', isDayGain ? 'text-emerald-400' : 'text-red-400')}>
            {isDayGain ? '+' : ''}{formatINR(data?.dayChange ?? 0)}
          </p>
        </div>
      </div>

      {/* Overall P&L */}
      <div className="bg-slate-800/50 rounded-lg px-3 py-2.5 flex items-center justify-between">
        <span className="text-xs text-slate-400">Overall P&amp;L</span>
        <span className={clsx('text-sm font-semibold tabular-nums', totalPnl >= 0 ? 'text-emerald-400' : 'text-red-400')}>
          {totalPnl >= 0 ? '+' : ''}{formatINR(totalPnl, { compact: true })} ({formatPct(totalPnlPct)})
        </span>
      </div>

      {/* Allocation bar */}
      <div>
        <div className="flex justify-between text-xs text-slate-500 mb-1.5">
          <span>Allocation</span>
          <span>{data?.allocationByType?.map(a => a.name).join(' / ')}</span>
        </div>
        <div className="flex rounded-full h-2 overflow-hidden">
          {data?.allocationByType?.map((seg) => (
            <div
              key={seg.name}
              className="h-full"
              style={{
                width: `${((seg.value / (data?.totalValue ?? 1)) * 100).toFixed(1)}%`,
                background: seg.color,
              }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[10px] text-slate-500 mt-1">
          {data?.allocationByType?.map((seg) => (
            <span key={seg.name}>
              {((seg.value / (data?.totalValue ?? 1)) * 100).toFixed(0)}% {seg.name}
            </span>
          ))}
        </div>
      </div>

      {/* Holdings */}
      <div className="space-y-0 divide-y divide-slate-700/40">
        {visibleHoldings?.map((h) => (
          <HoldingRow key={h.symbol} h={h} expanded />
        ))}
      </div>

      {(data?.holdings?.length ?? 0) > 5 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="text-xs text-indigo-400 hover:text-indigo-300 text-center py-1 transition-colors"
        >
          {showAll ? 'Show less' : `+${(data?.holdings?.length ?? 0) - 5} more holdings`}
        </button>
      )}
    </div>
  )
}
