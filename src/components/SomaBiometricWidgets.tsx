import React from 'react'
import type { CycleSlot } from '../utils/cycle'

/** Iconic circular radial starburst emblem inspired by SOMA biometric instruments */
export const SomaBrandMark: React.FC<{ label?: string }> = ({ label = 'IRONLOG' }) => (
  <div className="inline-flex items-center gap-2 select-none">
    <span className="w-7 h-7 rounded-full bg-[#151517] text-white flex items-center justify-center shadow-sm shrink-0">
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
        {Array.from({ length: 12 }).map((_, i) => {
          const deg = i * 30
          return (
            <line
              key={i}
              x1="12"
              y1="3.5"
              x2="12"
              y2="7.2"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
              transform={`rotate(${deg} 12 12)`}
              opacity={i % 2 === 0 ? 0.95 : 0.55}
            />
          )
        })}
        <circle cx="12" cy="12" r="2.2" fill="#E5E382" />
      </svg>
    </span>
    <span className="text-xs font-bold tracking-[0.16em] text-[#151517]">{label}</span>
  </div>
)

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

/** Smooth annular sector path for curved smoked-glass arc petals */
function describeArcPetal(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
) {
  const p1 = polarToCartesian(cx, cy, outerR, startDeg)
  const p2 = polarToCartesian(cx, cy, outerR, endDeg)
  const p3 = polarToCartesian(cx, cy, innerR, endDeg)
  const p4 = polarToCartesian(cx, cy, innerR, startDeg)
  const largeArc = endDeg - startDeg > 180 ? 1 : 0

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

interface SomaRadialCycleDialProps {
  slots: CycleSlot[]
  activeSlotIndex: number
  todaySlotIndex: number
  completedTrainDaysInRound: number
  onSelectSlot: (index: number) => void
}

/**
 * Interactive curved smoked-glass radial cycle wheel inspired directly by SOMA's
 * signature 4-petal arc dial wrapping a luminous pale-champagne core orb.
 */
export const SomaRadialCycleDial: React.FC<SomaRadialCycleDialProps> = React.memo(
  ({ slots, activeSlotIndex, todaySlotIndex, completedTrainDaysInRound, onSelectSlot }) => {
    const cx = 96
    const cy = 96
    const innerR = 45
    const outerR = 86
    const totalStart = -134
    const totalSpan = 264
    const gap = 6.5
    const n = Math.max(1, slots.length)
    const step = totalSpan / n

    const activeSlot = slots[activeSlotIndex] ?? slots[0]

    return (
      <div className="relative w-[176px] h-[176px] shrink-0 select-none">
        <svg viewBox="0 0 192 192" className="w-full h-full overflow-visible">
          <defs>
            <radialGradient id="soma-core-orb" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#F5F3AE" />
              <stop offset="62%" stopColor="#E6E482" />
              <stop offset="100%" stopColor="#C9C660" />
            </radialGradient>
            <linearGradient id="soma-petal-active" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(235,232,226,0.78)" />
              <stop offset="100%" stopColor="rgba(170,164,156,0.58)" />
            </linearGradient>
            <linearGradient id="soma-petal-idle" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(68,58,51,0.72)" />
              <stop offset="100%" stopColor="rgba(34,28,24,0.62)" />
            </linearGradient>
          </defs>

          {/* Subtle circular telemetry guide ring */}
          <circle
            cx={cx}
            cy={cy}
            r="90"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="0.75"
            strokeDasharray="2 4"
          />

          {/* Curved smoked-glass arc petals (胸 / 背 / 肩 / 休) */}
          {slots.map((slot, i) => {
            const startDeg = totalStart + i * step + gap / 2
            const endDeg = totalStart + (i + 1) * step - gap / 2
            const midDeg = (startDeg + endDeg) / 2
            const isSelected = slot.index === activeSlotIndex
            const isToday = slot.index === todaySlotIndex
            const isDone = slot.templateId !== null && slot.index < completedTrainDaysInRound
            const pathD = describeArcPetal(
              cx,
              cy,
              innerR,
              isSelected ? outerR + 3 : outerR,
              startDeg,
              endDeg,
            )
            const labelPos = polarToCartesian(cx, cy, (innerR + outerR) / 2 + 1, midDeg)
            const dotPos = polarToCartesian(cx, cy, outerR - 7, startDeg + 11)

            return (
              <g
                key={slot.index}
                onClick={() => onSelectSlot(slot.index)}
                className="cursor-pointer transition-opacity duration-150 hover:opacity-95"
              >
                <path
                  d={pathD}
                  fill={isSelected ? 'url(#soma-petal-active)' : 'url(#soma-petal-idle)'}
                  stroke={isSelected ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.2)'}
                  strokeWidth={isSelected ? 1.25 : 0.9}
                  strokeLinejoin="round"
                />
                {/* Tiny status indicator dot (champagne glow for today, crisp check for done) */}
                {isToday && (
                  <circle
                    cx={dotPos.x}
                    cy={dotPos.y}
                    r="2.6"
                    fill="#E6E482"
                    stroke={isSelected ? '#151517' : 'none'}
                    strokeWidth="0.6"
                  />
                )}
                <text
                  x={labelPos.x}
                  y={labelPos.y - 3}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isSelected ? '#151517' : 'rgba(255,255,255,0.92)'}
                  fontSize="13"
                  fontWeight="700"
                >
                  {slot.shortLabel}
                </text>
                <text
                  x={labelPos.x}
                  y={labelPos.y + 11}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isSelected ? 'rgba(21,21,23,0.65)' : 'rgba(255,255,255,0.52)'}
                  fontSize="8.5"
                  fontWeight="600"
                >
                  {isDone ? `D${slot.index + 1} ✓` : `D${slot.index + 1}`}
                </text>
              </g>
            )
          })}

          {/* Dark smoked bezel housing the glowing champagne core orb */}
          <circle
            cx={cx}
            cy={cy}
            r="36"
            fill="rgba(22, 18, 16, 0.78)"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1"
          />
          <circle
            cx={cx}
            cy={cy}
            r="22"
            fill="url(#soma-core-orb)"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="0.8"
          />
          <circle cx={cx} cy={cy - 6} r="2" fill="#151517" />
          <text
            x={cx}
            y={cy + 6}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#151517"
            fontSize="10.5"
            fontWeight="800"
          >
            D{activeSlot.index + 1}
          </text>
        </svg>
      </div>
    )
  },
)
SomaRadialCycleDial.displayName = 'SomaRadialCycleDial'

/** Subtle dual sine-wave telemetry curve inspired by SOMA's smoked-glass trend card */
export const SomaSineWaveMini: React.FC = React.memo(() => (
  <svg viewBox="0 0 180 42" className="w-full h-9 overflow-visible" aria-hidden="true">
    {/* Horizontal faint hairline reference */}
    <line
      x1="0"
      y1="24"
      x2="180"
      y2="24"
      stroke="rgba(255,255,255,0.12)"
      strokeWidth="0.7"
      strokeDasharray="2 3"
    />
    {/* Secondary muted wave */}
    <path
      d="M 2 24 C 22 36, 42 10, 66 22 C 88 34, 110 12, 134 22 C 152 30, 168 18, 178 21"
      fill="none"
      stroke="rgba(255,255,255,0.28)"
      strokeWidth="1"
    />
    {/* Primary crisp biometric wave */}
    <path
      d="M 2 22 C 24 8, 46 34, 70 20 C 94 6, 116 32, 140 16 C 156 8, 168 18, 178 14"
      fill="none"
      stroke="rgba(255,255,255,0.82)"
      strokeWidth="1.25"
    />
    {/* Peak drop line + glowing pale champagne telemetry node */}
    <line
      x1="140"
      y1="16"
      x2="140"
      y2="40"
      stroke="rgba(230,228,130,0.45)"
      strokeWidth="0.9"
      strokeDasharray="2 2"
    />
    <circle cx="140" cy="16" r="5.5" fill="rgba(230,228,130,0.25)" />
    <circle cx="140" cy="16" r="2.7" fill="#E6E482" />
  </svg>
))
SomaSineWaveMini.displayName = 'SomaSineWaveMini'

/** Airy circular dot-matrix ring inspired by SOMA's 波动性 93 card */
export const SomaDotRingGauge: React.FC<{ progress: number }> = React.memo(({ progress }) => {
  const clamped = Math.max(0, Math.min(1, progress))
  const totalDots = 18
  const litDots = Math.round(clamped * totalDots)
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0" aria-hidden="true">
      {Array.from({ length: totalDots }).map((_, i) => {
        const angle = -90 + (i * 360) / totalDots
        const outer = polarToCartesian(32, 32, 24, angle)
        const inner = polarToCartesian(32, 32, 18, angle)
        const active = i < litDots
        return (
          <g key={i}>
            <circle
              cx={outer.x}
              cy={outer.y}
              r={active ? 1.65 : 1.15}
              fill={active ? '#151517' : 'rgba(21,21,23,0.16)'}
            />
            <circle
              cx={inner.x}
              cy={inner.y}
              r="0.9"
              fill={active ? '#BDB83A' : 'rgba(21,21,23,0.1)'}
            />
          </g>
        )
      })}
    </svg>
  )
})
SomaDotRingGauge.displayName = 'SomaDotRingGauge'

/** Curved semi-circular horizon arc gauge inspired by SOMA's 时间调整 23/28天 widget */
export const SomaHorizonArcGauge: React.FC<{ percent: number }> = React.memo(({ percent }) => {
  const clamped = Math.max(0, Math.min(100, percent))
  const angleDeg = -160 + (clamped / 100) * 140
  const dot = polarToCartesian(60, 56, 44, angleDeg)
  const start = polarToCartesian(60, 56, 44, -160)
  const end = polarToCartesian(60, 56, 44, -20)

  return (
    <svg viewBox="0 0 120 44" className="w-full h-9 overflow-visible" aria-hidden="true">
      {/* Subtle full horizon track */}
      <path
        d={`M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A 44 44 0 0 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`}
        fill="none"
        stroke="rgba(21,21,23,0.13)"
        strokeWidth="1.5"
        strokeDasharray="2 3"
        strokeLinecap="round"
      />
      {/* Active champagne-olive progress span */}
      <path
        d={`M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A 44 44 0 0 1 ${dot.x.toFixed(1)} ${dot.y.toFixed(1)}`}
        fill="none"
        stroke="#C7C347"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx={dot.x} cy={dot.y} r="4.5" fill="rgba(205,201,76,0.28)" />
      <circle cx={dot.x} cy={dot.y} r="2.3" fill="#151517" />
    </svg>
  )
})
SomaHorizonArcGauge.displayName = 'SomaHorizonArcGauge'
