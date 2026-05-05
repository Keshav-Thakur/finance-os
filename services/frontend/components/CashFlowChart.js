import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { formatINR } from '../lib/api'

function CashFlowTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="custom-tooltip space-y-1.5">
      <p className="text-xs font-semibold text-slate-300 border-b border-slate-700 pb-1 mb-1">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4 text-xs">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
            <span className="text-slate-400 capitalize">{p.name}</span>
          </span>
          <span className="font-medium tabular-nums" style={{ color: p.color }}>
            {formatINR(p.value, { compact: true })}
          </span>
        </div>
      ))}
    </div>
  )
}

/**
 * CashFlowChart — grouped bar chart of monthly income vs expenses.
 * Props:
 *   data: Array<{ month, income, expenses, savings }>
 *   loading: boolean
 */
export default function CashFlowChart({ data, loading }) {
  if (loading) {
    return (
      <div className="card p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-32 bg-slate-700 rounded" />
          <div className="h-56 bg-slate-700/40 rounded" />
        </div>
      </div>
    )
  }

  return (
    <div className="card p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">Monthly Cash Flow</h2>
        <span className="badge badge-neutral">Last 12 months</span>
      </div>

      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: -10 }}
            barGap={2}
            barCategoryGap="28%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2d3d" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
            />
            <Tooltip content={<CashFlowTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
              formatter={(value) => <span className="text-slate-400 capitalize">{value}</span>}
            />
            <Bar dataKey="income" fill="#6366f1" radius={[3, 3, 0, 0]} name="income" maxBarSize={24} />
            <Bar dataKey="expenses" fill="#ec4899" radius={[3, 3, 0, 0]} name="expenses" maxBarSize={24} />
            <Bar dataKey="savings" fill="#10b981" radius={[3, 3, 0, 0]} name="savings" maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
