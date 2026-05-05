import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'

function SavingsTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="custom-tooltip text-xs">
      <p className="text-slate-400">{label}</p>
      <p className="font-semibold text-indigo-400">{payload[0].value.toFixed(1)}%</p>
    </div>
  )
}

/**
 * SavingsRateChart — line chart of monthly savings rate %.
 * Props:
 *   data: Array<{ month, rate }>
 *   loading: boolean
 */
export default function SavingsRateChart({ data, loading }) {
  if (loading) {
    return (
      <div className="card p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-32 bg-slate-700 rounded" />
          <div className="h-36 bg-slate-700/40 rounded" />
        </div>
      </div>
    )
  }

  const avg = data?.length
    ? (data.reduce((s, d) => s + d.rate, 0) / data.length).toFixed(1)
    : 0

  return (
    <div className="card p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">Savings Rate</h2>
        <span className="badge badge-gain">{avg}% avg</span>
      </div>

      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="savingsGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2d3d" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: '#64748b', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              domain={['auto', 'auto']}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip content={<SavingsTooltip />} />
            <Line
              type="monotone"
              dataKey="rate"
              stroke="url(#savingsGradient)"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4, fill: '#6366f1', strokeWidth: 0 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
