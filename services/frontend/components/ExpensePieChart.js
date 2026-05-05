import { useState } from 'react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Sector,
} from 'recharts'
import { formatINR } from '../lib/api'

function renderActiveShape(props) {
  const {
    cx, cy, innerRadius, outerRadius, startAngle, endAngle,
    fill, payload, percent, value,
  } = props

  return (
    <g>
      <text x={cx} y={cy - 14} textAnchor="middle" fill="#f1f5f9" className="text-sm" fontSize={13} fontWeight={600}>
        {payload.name.split(' ')[0]}
      </text>
      <text x={cx} y={cy + 6} textAnchor="middle" fill="#94a3b8" fontSize={11}>
        {formatINR(value, { compact: true })}
      </text>
      <text x={cx} y={cy + 22} textAnchor="middle" fill="#64748b" fontSize={10}>
        {(percent * 100).toFixed(1)}%
      </text>
      <Sector
        cx={cx} cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
      <Sector
        cx={cx} cy={cy}
        innerRadius={outerRadius + 10}
        outerRadius={outerRadius + 12}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
    </g>
  )
}

/**
 * ExpensePieChart — interactive donut chart of expense categories.
 * Props:
 *   data: Array<{ name, value, color }>
 *   loading: boolean
 */
export default function ExpensePieChart({ data, loading }) {
  const [activeIndex, setActiveIndex] = useState(0)

  const total = data?.reduce((s, d) => s + d.value, 0) ?? 0

  if (loading) {
    return (
      <div className="card p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-36 bg-slate-700 rounded" />
          <div className="h-56 bg-slate-700/40 rounded-full mx-auto w-56" />
        </div>
      </div>
    )
  }

  return (
    <div className="card p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">Top Expenses</h2>
        <span className="text-xs text-slate-500">This month</span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* Donut */}
        <div className="h-52 w-52 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                activeIndex={activeIndex}
                activeShape={renderActiveShape}
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={58}
                outerRadius={80}
                dataKey="value"
                onMouseEnter={(_, index) => setActiveIndex(index)}
              >
                {data?.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Legend list */}
        <div className="flex-1 w-full space-y-1.5">
          {data?.map((item, i) => (
            <button
              key={item.name}
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors ${
                activeIndex === i ? 'bg-slate-700/60' : 'hover:bg-slate-700/30'
              }`}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: item.color }} />
                <span className="text-slate-300 truncate">{item.name}</span>
              </span>
              <span className="flex items-center gap-2 flex-shrink-0 ml-2">
                <span className="text-slate-400 tabular-nums">{formatINR(item.value)}</span>
                <span className="text-slate-500 w-10 text-right tabular-nums">
                  {((item.value / total) * 100).toFixed(0)}%
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-700/60 pt-3 flex justify-between">
        <span className="stat-label">Total Expenses</span>
        <span className="text-sm font-semibold text-slate-200 tabular-nums">
          {formatINR(total)}
        </span>
      </div>
    </div>
  )
}
