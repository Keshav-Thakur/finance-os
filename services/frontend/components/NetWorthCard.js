import { useMemo } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
} from 'recharts'
import { formatINR, formatPct } from '../lib/api'
import clsx from 'clsx'

function SparkTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  return (
    <div className="custom-tooltip text-xs">
      <span className="text-slate-300">{formatINR(payload[0].value, { compact: true })}</span>
    </div>
  )
}

/**
 * NetWorthCard — shows current net worth, MoM change, and a 12-month sparkline.
 * Props:
 *   data: { current, previousMonth, change, changePct, sparkline: number[] }
 *   loading: boolean
 */
export default function NetWorthCard({ data, loading }) {
  const isGain = (data?.change ?? 0) >= 0
  const sparkData = useMemo(
    () => (data?.sparkline ?? []).map((v, i) => ({ i, value: v })),
    [data]
  )

  if (loading) {
    return (
      <div className="card p-6 col-span-2">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-24 bg-slate-700 rounded" />
          <div className="h-8 w-48 bg-slate-700 rounded" />
          <div className="h-16 bg-slate-700/40 rounded" />
        </div>
      </div>
    )
  }

  return (
    <div data-testid="net-worth-card" className="card p-6 col-span-2 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="stat-label">Net Worth</p>
          <p className="text-3xl font-bold text-slate-50 tabular-nums mt-1">
            {formatINR(data?.current ?? 0, { compact: true })}
          </p>
          <p className="text-sm text-slate-400 mt-0.5">
            {formatINR(data?.current ?? 0)}
          </p>
        </div>
        <div className="text-right">
          <span
            className={clsx(
              'badge text-sm',
              isGain ? 'badge-gain' : 'badge-loss'
            )}
          >
            {isGain ? '▲' : '▼'} {formatPct(Math.abs(data?.changePct ?? 0), false)}
          </span>
          <p className={clsx('text-xs mt-1', isGain ? 'text-emerald-400' : 'text-red-400')}>
            {isGain ? '+' : ''}{formatINR(data?.change ?? 0)} vs last month
          </p>
        </div>
      </div>

      {/* Sparkline */}
      <div className="h-20 -mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sparkData} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id="sparkGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={isGain ? '#10b981' : '#ef4444'} stopOpacity={0.25} />
                <stop offset="95%" stopColor={isGain ? '#10b981' : '#ef4444'} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Tooltip content={<SparkTooltip />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={isGain ? '#10b981' : '#ef4444'}
              strokeWidth={2}
              fill="url(#sparkGradient)"
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Footer stats */}
      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-700/60">
        {[
          { label: 'Invested', value: formatINR(3_12_840, { compact: true }) },
          { label: 'Cash', value: formatINR(2_56_500, { compact: true }) },
          { label: 'Savings Rate', value: '47.2%' },
        ].map(({ label, value }) => (
          <div key={label} className="text-center">
            <p className="stat-label text-[10px]">{label}</p>
            <p className="text-sm font-semibold text-slate-200 mt-0.5">{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
