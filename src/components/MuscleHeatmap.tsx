import React, { useId } from 'react'
import type { MuscleId } from '../types/fitness'
import type { MuscleStats } from '../utils/analytics'
import { MUSCLES, getVolumeStatus } from '../data/muscles'
import {
  BODY_ANATOMY_BACK,
  BODY_ANATOMY_FRONT,
  type AnatomicalBodySide,
  type AnatomicalMuscleGroup,
} from '../data/bodyAnatomyPaths'

export type HeatmapMode = 'volume' | 'recovery' | 'deficit' | 'exercise' | 'plan'

interface MuscleHeatmapProps {
  mode: HeatmapMode
  muscleStats?: Record<MuscleId, MuscleStats>
  periodDays?: number
  selectedMuscle?: MuscleId | null
  onSelectMuscle?: (muscleId: MuscleId) => void
  primaryMuscle?: MuscleId
  primaryMuscles?: MuscleId[]
  secondaryMuscles?: MuscleId[]
  compact?: boolean
  svgHeightOverride?: number
  isLight?: boolean
}

type MuscleTone =
  | 'inactive'
  | 'low'
  | 'mid'
  | 'strong'
  | 'crimson'
  | 'secondary'
  | 'ready'
  | 'recovering'

const VOLUME_PRIORITY: Record<string, number> = {
  none: 0,
  low: 1,
  building: 2,
  optimal: 3,
  high: 4,
}

const DEFICIT_PRIORITY: Record<string, number> = {
  none: 3,
  low: 2,
  building: 1,
  optimal: 0,
  high: 0,
}

export const MuscleHeatmap: React.FC<MuscleHeatmapProps> = React.memo(({
  mode,
  muscleStats,
  periodDays = 7,
  selectedMuscle,
  onSelectMuscle,
  primaryMuscle,
  primaryMuscles,
  secondaryMuscles = [],
  compact = false,
  svgHeightOverride,
  isLight = true,
}) => {
  const uid = useId().replace(/:/g, '')
  const resolvedPrimaryMuscles = primaryMuscles ?? (primaryMuscle ? [primaryMuscle] : [])

  // Editorial Monochrome Sculpture palette (zero neon)
  const palette = isLight
    ? {
        bodyTop: '#F5F6F9',
        bodyBottom: '#EAECEF',
        outline: '#C5C9D3',
        headFill: '#E5E7EE',
        hairFill: '#CFD3DD',
        structuralFill: '#E6E8EE',
        inactiveFill: '#D7DBE3',
        lowFill: '#B2B6C1',
        midTop: '#62626D',
        midBottom: '#474750',
        strongTop: '#242429',
        strongBottom: '#0E0E11',
        crimsonTop: '#DC4B3E',
        crimsonBottom: '#B83226',
        secondaryTop: '#E7A39C',
        secondaryBottom: '#D68981',
        readyTop: '#9AA84D',
        readyBottom: '#7E8B39',
        recoveringTop: '#D6A156',
        recoveringBottom: '#B8813B',
        seamStroke: '#F7F8FA',
        crimsonStroke: '#9E281E',
        shadowFill: 'rgba(17, 17, 19, 0.065)',
        secondaryDot: '#DF958D',
        readyDot: '#8D9A43',
        recoveringDot: '#C99148',
      }
    : {
        bodyTop: '#1E1E24',
        bodyBottom: '#16161B',
        outline: '#3A3A46',
        headFill: '#292932',
        hairFill: '#353541',
        structuralFill: '#25252E',
        inactiveFill: '#31313B',
        lowFill: '#545460',
        midTop: '#9E9EAA',
        midBottom: '#7E7E8A',
        strongTop: '#FAFAFC',
        strongBottom: '#D8D8E0',
        crimsonTop: '#E05245',
        crimsonBottom: '#BD362A',
        secondaryTop: '#9A4B44',
        secondaryBottom: '#7A352F',
        readyTop: '#C5C85E',
        readyBottom: '#9EA342',
        recoveringTop: '#DAA65E',
        recoveringBottom: '#B6813B',
        seamStroke: '#141418',
        crimsonStroke: '#F5857A',
        shadowFill: 'rgba(0, 0, 0, 0.34)',
        secondaryDot: '#8D423B',
        readyDot: '#B4B950',
        recoveringDot: '#CA934A',
      }

  const resolveGroupTone = (group: AnatomicalMuscleGroup): MuscleTone => {
    if (mode === 'exercise' || mode === 'plan') {
      if (group.muscles.some((m) => resolvedPrimaryMuscles.includes(m))) return 'crimson'
      if (group.muscles.some((m) => secondaryMuscles.includes(m))) return 'secondary'
      return 'inactive'
    }

    if (!muscleStats) return 'inactive'

    const activeIds =
      selectedMuscle && group.muscles.includes(selectedMuscle)
        ? [selectedMuscle]
        : group.muscles

    if (mode === 'recovery') {
      const lowestRecovery = Math.min(
        ...activeIds.map((id) => muscleStats[id]?.recoveryPercent ?? 100),
      )
      if (lowestRecovery < 60) return 'crimson'
      if (lowestRecovery < 85) return 'recovering'
      return 'ready'
    }

    if (mode === 'deficit') {
      let bestLevel: 'none' | 'low' | 'building' | 'optimal' | 'high' = 'optimal'
      for (const id of activeIds) {
        const st = muscleStats[id]
        const vol = getVolumeStatus(st?.effectiveSets ?? 0, MUSCLES[id], periodDays, isLight)
        if (DEFICIT_PRIORITY[vol.level] > DEFICIT_PRIORITY[bestLevel]) {
          bestLevel = vol.level
        }
      }
      if (bestLevel === 'none') return 'crimson'
      if (bestLevel === 'low') return 'mid'
      return 'inactive'
    }

    // Default: volume
    let bestLevel: 'none' | 'low' | 'building' | 'optimal' | 'high' = 'none'
    for (const id of activeIds) {
      const st = muscleStats[id]
      if (!st || st.effectiveSets <= 0) continue
      const vol = getVolumeStatus(st.effectiveSets, MUSCLES[id], periodDays, isLight)
      if (VOLUME_PRIORITY[vol.level] > VOLUME_PRIORITY[bestLevel]) {
        bestLevel = vol.level
      }
    }
    if (bestLevel === 'high') return 'crimson'
    if (bestLevel === 'optimal') return 'strong'
    if (bestLevel === 'building') return 'mid'
    if (bestLevel === 'low') return 'low'
    return 'inactive'
  }

  const toneToFill = (tone: MuscleTone, sideKey: 'front' | 'back'): string => {
    switch (tone) {
      case 'crimson':
        return `url(#${uid}-${sideKey}-crimson)`
      case 'secondary':
        return `url(#${uid}-${sideKey}-secondary)`
      case 'ready':
        return `url(#${uid}-${sideKey}-ready)`
      case 'recovering':
        return `url(#${uid}-${sideKey}-recovering)`
      case 'strong':
        return `url(#${uid}-${sideKey}-strong)`
      case 'mid':
        return `url(#${uid}-${sideKey}-mid)`
      case 'low':
        return palette.lowFill
      case 'inactive':
      default:
        return palette.inactiveFill
    }
  }

  const svgHeight = svgHeightOverride ?? (compact ? 228 : 276)
  // Convert crisp screen-pixel widths into native SVG viewBox units (1286 height)
  // avoiding expensive per-path `vectorEffect="non-scaling-stroke"` geometry recomputation.
  const unitScale = 1286 / svgHeight

  const renderFigure = (
    side: AnatomicalBodySide,
    sideKey: 'front' | 'back',
    ariaLabel: string,
    centerX: number,
  ) => {
    const bodyFillId = `${uid}-${sideKey}-body`
    const crimsonId = `${uid}-${sideKey}-crimson`
    const secondaryId = `${uid}-${sideKey}-secondary`
    const readyId = `${uid}-${sideKey}-ready`
    const recoveringId = `${uid}-${sideKey}-recovering`
    const strongId = `${uid}-${sideKey}-strong`
    const midId = `${uid}-${sideKey}-mid`

    // Draw inactive muscles first, highlighted/selected muscles on top so borders never clip
    const sortedGroups = [...side.muscles].sort((a, b) => {
      const aSelected = selectedMuscle ? a.muscles.includes(selectedMuscle) : false
      const bSelected = selectedMuscle ? b.muscles.includes(selectedMuscle) : false
      if (aSelected !== bSelected) return aSelected ? 1 : -1
      const aTone = resolveGroupTone(a)
      const bTone = resolveGroupTone(b)
      const aActive = aTone !== 'inactive' ? 1 : 0
      const bActive = bTone !== 'inactive' ? 1 : 0
      return aActive - bActive
    })

    return (
      <svg
        viewBox={side.viewBox}
        style={{ height: svgHeight, contain: 'layout style paint' }}
        className="w-auto max-w-full overflow-visible"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id={bodyFillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.bodyTop} />
            <stop offset="100%" stopColor={palette.bodyBottom} />
          </linearGradient>
          <linearGradient id={crimsonId} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={palette.crimsonTop} />
            <stop offset="100%" stopColor={palette.crimsonBottom} />
          </linearGradient>
          <linearGradient id={secondaryId} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={palette.secondaryTop} />
            <stop offset="100%" stopColor={palette.secondaryBottom} />
          </linearGradient>
          <linearGradient id={readyId} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={palette.readyTop} />
            <stop offset="100%" stopColor={palette.readyBottom} />
          </linearGradient>
          <linearGradient id={recoveringId} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={palette.recoveringTop} />
            <stop offset="100%" stopColor={palette.recoveringBottom} />
          </linearGradient>
          <linearGradient id={strongId} x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stopColor={palette.strongTop} />
            <stop offset="100%" stopColor={palette.strongBottom} />
          </linearGradient>
          <linearGradient id={midId} x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stopColor={palette.midTop} />
            <stop offset="100%" stopColor={palette.midBottom} />
          </linearGradient>
        </defs>

        {/* Subtle gallery floor shadow to anchor the figure */}
        <ellipse cx={centerX} cy="1354" rx="146" ry="15" fill={palette.shadowFill} />

        {/* 1. Sculpted full-body alabaster/obsidian silhouette fill */}
        <path d={`${side.outline} Z`} fill={`url(#${bodyFillId})`} stroke="none" />

        {/* 2. Structural non-target musculature (neck, forearms, hands, knees, shins, lower-back, feet) */}
        <g
          fill={palette.structuralFill}
          stroke={palette.seamStroke}
          strokeWidth={0.45 * unitScale}
          className="pointer-events-none"
        >
          {side.structural.map((d, idx) => (
            <path key={idx} d={d} />
          ))}
        </g>

        {/* 3. Sculpted mannequin head & hair */}
        <g className="pointer-events-none">
          {side.head.map((d, idx) => (
            <path
              key={`head-${idx}`}
              d={d}
              fill={palette.headFill}
              stroke={palette.outline}
              strokeWidth={0.75 * unitScale}
            />
          ))}
          {side.hair.map((d, idx) => (
            <path
              key={`hair-${idx}`}
              d={d}
              fill={palette.hairFill}
              stroke={palette.outline}
              strokeWidth={0.95 * unitScale}
            />
          ))}
        </g>

        {/* 4. Targetable anatomical muscle regions (13 sports-science muscles) */}
        {sortedGroups.map((group) => {
          const tone = resolveGroupTone(group)
          const isSelected = Boolean(selectedMuscle && group.muscles.includes(selectedMuscle))
          const isDimmed = Boolean(selectedMuscle && !isSelected)
          const isPrimaryHighlight = (mode === 'exercise' || mode === 'plan') && tone === 'crimson'

          const fill = toneToFill(tone, sideKey)
          const fillOpacity =
            mode === 'exercise' || mode === 'plan'
              ? isDimmed
                ? 0.32
                : tone === 'crimson'
                  ? 1
                  : tone === 'secondary'
                    ? 0.94
                    : 0.86
              : isDimmed
                ? 0.34
                : 0.96

          const stroke = isSelected
            ? '#C83E31'
            : isPrimaryHighlight
              ? palette.crimsonStroke
              : palette.seamStroke
          const strokeWidth = (isSelected ? 1.85 : isPrimaryHighlight ? 0.65 : 0.55) * unitScale

          const label = group.muscles.map((id) => MUSCLES[id].name).join(' / ')

          return (
            <g
              key={group.id}
              fill={fill}
              fillOpacity={fillOpacity}
              stroke={stroke}
              strokeWidth={strokeWidth}
              className={
                onSelectMuscle
                  ? 'cursor-pointer transition-opacity duration-200 hover:opacity-80'
                  : 'transition-opacity duration-200'
              }
              onClick={onSelectMuscle ? () => onSelectMuscle(group.primaryClickMuscle) : undefined}
            >
              <title>{label}</title>
              {group.paths.map((d, idx) => (
                <path key={idx} d={d} />
              ))}
            </g>
          )
        })}

        {/* 5. Continuous outer body contour line */}
        <path
          d={side.outline}
          fill="none"
          stroke={palette.outline}
          strokeWidth={1.05 * unitScale}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none"
        />
      </svg>
    )
  }

  return (
    <div className="w-full select-none">
      <div className="grid grid-cols-2 gap-2 items-end justify-items-center pt-1">
        {/* FRONT VIEW */}
        <div className="flex flex-col items-center w-full">
          {renderFigure(BODY_ANATOMY_FRONT, 'front', '人体正面解剖肌群图', 364)}
          <span className="text-[10px] font-semibold tracking-[0.06em] mt-2.5 px-3 py-0.5 rounded-full chip-neutral">
            FRONT · 正面
          </span>
        </div>

        {/* BACK VIEW */}
        <div className="flex flex-col items-center w-full">
          {renderFigure(BODY_ANATOMY_BACK, 'back', '人体背面解剖肌群图', 1084)}
          <span className="text-[10px] font-semibold tracking-[0.06em] mt-2.5 px-3 py-0.5 rounded-full chip-neutral">
            BACK · 背面
          </span>
        </div>
      </div>

      {/* Mode-Adaptive Editorial Legend */}
      {mode === 'volume' && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 mt-4 text-[11px] text-zinc-500">
          <LegendDot color={palette.inactiveFill} label="未训练" />
          <LegendDot color={palette.lowFill} label="起步" />
          <LegendDot color={isLight ? '#52525B' : '#9696A2'} label="接近达标" />
          <LegendDot color={isLight ? '#111113' : '#F4F4F5'} label="黄金区间" />
          <LegendDot color="#C83E31" label="高负荷" />
        </div>
      )}

      {mode === 'recovery' && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 mt-4 text-[11px] text-zinc-500">
          <LegendDot color={palette.readyDot} label="满血可练 (≥85%)" />
          <LegendDot color={palette.recoveringDot} label="恢复中 (60–84%)" />
          <LegendDot color="#C83E31" label="疲劳修复 (<60%)" />
        </div>
      )}

      {mode === 'deficit' && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 mt-4 text-[11px] text-zinc-500">
          <LegendDot color="#C83E31" label="严重遗漏 (0组)" />
          <LegendDot color={isLight ? '#52525B' : '#9696A2'} label="组数偏少" />
          <LegendDot color={palette.inactiveFill} label="已覆盖 / 达标" />
        </div>
      )}

      {mode === 'exercise' && (
        <div className="flex items-center justify-center gap-4 mt-3.5 text-[11px] text-zinc-500">
          <LegendDot color="#C83E31" label="主练肌群 (1.0组)" />
          <LegendDot color={palette.secondaryDot} label="协同肌群 (0.5组)" />
        </div>
      )}

      {mode === 'plan' && (
        <div className="flex items-center justify-center gap-4 mt-3 text-[11px] text-zinc-500">
          <LegendDot color="#C83E31" label="本计划主练" />
          <LegendDot color={palette.secondaryDot} label="协同练到" />
        </div>
      )}
    </div>
  )
})

MuscleHeatmap.displayName = 'MuscleHeatmap'

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium">
      <span
        className="w-2.5 h-2.5 rounded-full inline-block border border-black/10"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  )
}
