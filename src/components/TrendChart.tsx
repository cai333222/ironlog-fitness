import React, { useState } from 'react'

export interface ChartPoint {
  label: string
  value: number
  sublabel?: string
}

interface TrendChartProps {
  points: ChartPoint[]
  unit: string
  accentColor?: string
  isLight?: boolean
}

export const TrendChart: React.FC<TrendChartProps> = ({
  points,
  unit,
  accentColor,
  isLight = true,
}) => {
  const [activeIndex, setActiveIndex] = useState<number>(points.length - 1)
  const strokeColor = accentColor ?? (isLight ? '#111113' : '#FAFAFA')

  if (points.length === 0) {
    return (
      <div className="h-36 flex items-center justify-center text-xs text-zinc-400">
        暂无足够历史数据绘制趋势
      </div>
    )
  }

  const width = 320
  const height = 140
  const padX = 24
  const padY = 20

  const values = points.map((p) => p.value)
  const minVal = Math.min(...values)
  const maxVal = Math.max(...values)
  const range = Math.max(1, maxVal - minVal)

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2)
    const y =
      points.length === 1
        ? height / 2
        : height - padY - ((p.value - minVal) / range) * (height - padY * 2)
    return { x, y, ...p }
  })

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ')
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`
      : ''

  const safeIdx = Math.min(activeIndex, coords.length - 1)
  const selected = coords[safeIdx]

  return (
    <div>
      {selected && (
        <div className="flex items-baseline justify-between mb-2 px-1">
          <div className="text-xs text-zinc-500">
            {selected.label}
            {selected.sublabel ? ` · ${selected.sublabel}` : ''}
          </div>
          <div className="text-sm font-bold tabular-nums" style={{ color: strokeColor }}>
            {selected.value} {unit}
          </div>
        </div>
      )}

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
        <defs>
          <linearGradient id="monoTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((t) => {
          const y = padY + t * (height - padY * 2)
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke={isLight ? 'rgba(17,17,19,0.08)' : 'rgba(255,255,255,0.08)'}
              strokeDasharray="3 3"
            />
          )
        })}

        {areaPath && <path d={areaPath} fill="url(#monoTrendGrad)" />}

        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c, idx) => {
          const isSelected = idx === safeIdx
          return (
            <g
              key={`${c.label}-${idx}`}
              className="cursor-pointer"
              onClick={() => setActiveIndex(idx)}
            >
              <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
              <circle
                cx={c.x}
                cy={c.y}
                r={isSelected ? 5 : 3.2}
                fill={isSelected ? (isLight ? '#FFFFFF' : '#111113') : strokeColor}
                stroke={strokeColor}
                strokeWidth={isSelected ? 2.5 : 1.5}
              />
            </g>
          )
        })}
      </svg>

      <div className="flex justify-between text-[10px] text-zinc-400 px-2 mt-0.5 tabular-nums">
        <span>{points[0]?.label}</span>
        {points.length > 2 && <span>{points[Math.floor(points.length / 2)]?.label}</span>}
        {points.length > 1 && <span>{points[points.length - 1]?.label}</span>}
      </div>
    </div>
  )
}
