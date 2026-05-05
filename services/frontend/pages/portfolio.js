import Head from 'next/head'
import useSWR from 'swr'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { api, MOCK, formatINR, formatPct } from '../lib/api'
import Layout from '../components/Layout'
import clsx from 'clsx'

const TYPE_COLORS = { stock: 'bg-indigo-500/20 text-indigo-400', mf: 'bg-purple-500/20 text-purple-400' }
const TYPE_LABELS = { stock: 'EQ', mf: 'MF' }

function PerfTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="custom-tooltip text-xs">
      <p className="text-slate-400">{label}</p>
      <p className="font-semibold text-indigo-300">{formatINR(payload[0].value, { compact: true })}</p>
    </div>
  )
}

function AllocationTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  return (
    <div className="custom-tooltip text-xs">
      <p className="font-semibold text-slate-200">{payload[0].name}</p>
      <p style={{ color: payload[0].payload.color }}>{formatINR(payload[0].value, { compact: true })}</p>
    </div>
  )
}

function HoldingRow({ h }) {
  const isGain = h.pnl >= 0
  const pct = (h.currentValue / h.currentValue) // placeholder for allocation %
  return (
    <div className="grid grid-cols-[auto_1fr_auto_auto_auto] sm:grid-cols-[auto_1fr_auto_auto_auto_auto] items-center gap-3 py-3 border-b border-slate-700/30 last:border-0 hover:bg-slate-700/10 px-2 -mx-2 rounded-lg transition-colors">
      {/* Type badge */}
      <span className={clsx('text-[10px] font-bold px-1.5 py-0.5 rounded', TYPE_COLORS[h.type])}>
        {TYPE_LABELS[h.type]}
      </span>

      {/* Name */}
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-200">{h.symbol}</p>
        <p className="text-[11px] text-slate-500 truncate">{h.name}</p>
      </div>

      {/* Qty */}
      <div className="text-right hidden sm:block">
        <p className="text-xs text-slate-400">{h.qty.toFixed(h.type === 'mf' ? 3 : 0)}</p>
        <p className="text-[10px] text-slate-600">qty</p>
      </div>

      {/* CMP */}
      <div className="text-right">
        <p className="text-xs font-medium text-slate-300 tabular-nums">{formatINR(h.cmp)}</p>
        <p className="text-[10px] text-slate-600">{h.exchange}</p>
      </div>

      {/* P&L */}
      <div className="text-right">
        <p className={clsx('text-xs font-semibold tabular-nums', isGain ? 'text-emerald-400' : 'text-red-400')}>
          {isGain ? '+' : ''}{formatINR(h.pnl, { compact: true })}
        </p>
        <p className={clsx('text-[10px] tabular-nums', isGain ? 'text-emerald-500' : 'text-red-500')}>
          {formatPct(h.pnlPct)}
        </p>
      </div>

      {/* Current value */}
      <div className="text-right hidden sm:block">
        <p className="text-sm font-bold text-slate-200 tabular-nums">
          {formatINR(h.currentValue, { compact: true })}
        </p>
        <p className="text-[10px] text-slate-600 tabular-nums">
          avg {formatINR(h.avgPrice)}
        </p>
      </div>
    </div>
  )
}

export default function PortfolioPage() {
  const { data: portfolio, isLoading } = useSWR('portfolio', api.getPortfolio, {
    fallbackData: MOCK.portfolio,
    refreshInterval: 60_000,
  })

  const isDayGain = (portfolio?.dayChange ?? 0) >= 0
  const totalInvested = portfolio?.holdings?.reduce((s, h) => s + h.invested, 0) ?? 0
  const totalPnl = (portfolio?.totalValue ?? 0) - totalInvested
  const totalPnlPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0

  const stocks = portfolio?.holdings?.filter((h) => h.type === 'stock') ?? []
  const mf = portfolio?.holdings?.filter((h) => h.type === 'mf') ?? []

  return (
    <>
      <Head>
        <title>Portfolio — finance-os</title>
      </Head>
      <Layout>
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-100">Portfolio</h1>
            <p className="text-sm text-slate-500 mt-0.5">NSE · BSE · Mutual Funds</p>
          </div>
          <span className="badge badge-gain text-[10px]">Live prices</span>
        </div>

        {/* Portfolio hero stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="card col-span-2 sm:col-span-1 px-4 py-4">
            <p className="stat-label text-[10px]">Current Value</p>
            <p className="text-2xl font-bold text-slate-50 tabular-nums mt-1">
              {formatINR(portfolio?.totalValue ?? 0, { compact: true })}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{formatINR(portfolio?.totalValue ?? 0)}</p>
          </div>
          <div className="card px-4 py-4">
            <p className="stat-label text-[10px]">Invested</p>
            <p className="text-lg font-bold text-slate-200 tabular-nums mt-1">
              {formatINR(totalInvested, { compact: true })}
            </p>
          </div>
          <div className={clsx('card px-4 py-4', totalPnl >= 0 ? 'glow-gain' : 'glow-loss')}>
            <p className="stat-label text-[10px]">Total P&L</p>
            <p className={clsx('text-lg font-bold tabular-nums mt-1', totalPnl >= 0 ? 'text-emerald-400' : 'text-red-400')}>
              {totalPnl >= 0 ? '+' : ''}{formatINR(totalPnl, { compact: true })}
            </p>
            <p className={clsx('text-xs tabular-nums', totalPnl >= 0 ? 'text-emerald-500' : 'text-red-500')}>
              {formatPct(totalPnlPct)}
            </p>
          </div>
          <div className={clsx('card px-4 py-4', isDayGain ? 'glow-gain' : 'glow-loss')}>
            <p className="stat-label text-[10px]">Today&apos;s P&L</p>
            <p className={clsx('text-lg font-bold tabular-nums mt-1', isDayGain ? 'text-emerald-400' : 'text-red-400')}>
              {isDayGain ? '+' : ''}{formatINR(portfolio?.dayChange ?? 0, { compact: true })}
            </p>
            <p className={clsx('text-xs tabular-nums', isDayGain ? 'text-emerald-500' : 'text-red-500')}>
              {formatPct(portfolio?.dayChangePct ?? 0)}
            </p>
          </div>
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* Performance chart */}
          <div className="card p-6">
            <h2 className="section-title mb-4">Portfolio Performance</h2>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={portfolio?.performanceSeries}
                  margin={{ top: 4, right: 4, bottom: 0, left: -10 }}
                >
                  <defs>
                    <linearGradient id="perfGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2d3d" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
                  />
                  <Tooltip content={<PerfTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#6366f1"
                    strokeWidth={2}
                    fill="url(#perfGradient)"
                    dot={false}
                    activeDot={{ r: 4, fill: '#6366f1', strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Allocation donut */}
          <div className="card p-6">
            <h2 className="section-title mb-4">Allocation</h2>
            <div className="flex items-center gap-6">
              <div className="h-44 w-44 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={portfolio?.allocationByType}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={72}
                      dataKey="value"
                    >
                      {portfolio?.allocationByType?.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip content={<AllocationTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-4 flex-1">
                {portfolio?.allocationByType?.map((seg) => (
                  <div key={seg.name}>
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: seg.color }} />
                        <span className="text-sm text-slate-300">{seg.name}</span>
                      </div>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {((seg.value / (portfolio?.totalValue ?? 1)) * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${((seg.value / (portfolio?.totalValue ?? 1)) * 100).toFixed(1)}%`,
                          background: seg.color,
                        }}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{formatINR(seg.value, { compact: true })}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Holdings tables */}
        <div className="space-y-4">
          {/* Stocks */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="section-title">Equity Holdings</h2>
              <span className="badge badge-neutral">{stocks.length} stocks</span>
            </div>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-12 bg-slate-700/40 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div>
                <div className="hidden sm:grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-3 px-2 pb-2 border-b border-slate-700/60 text-[10px] text-slate-600 uppercase tracking-wider">
                  <span>Type</span>
                  <span>Instrument</span>
                  <span className="text-right">Qty</span>
                  <span className="text-right">CMP</span>
                  <span className="text-right">P&L</span>
                  <span className="text-right">Value</span>
                </div>
                {stocks.map((h) => <HoldingRow key={h.symbol} h={h} />)}
              </div>
            )}
          </div>

          {/* Mutual Funds */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="section-title">Mutual Funds</h2>
              <span className="badge badge-neutral">{mf.length} funds</span>
            </div>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-12 bg-slate-700/40 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div>
                <div className="hidden sm:grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-3 px-2 pb-2 border-b border-slate-700/60 text-[10px] text-slate-600 uppercase tracking-wider">
                  <span>Type</span>
                  <span>Fund</span>
                  <span className="text-right">Units</span>
                  <span className="text-right">NAV</span>
                  <span className="text-right">P&L</span>
                  <span className="text-right">Value</span>
                </div>
                {mf.map((h) => <HoldingRow key={h.symbol} h={h} />)}
              </div>
            )}
          </div>
        </div>
      </Layout>
    </>
  )
}
