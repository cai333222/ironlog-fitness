import React, { useMemo, useState } from 'react'
import { Clock, X } from 'lucide-react'
import type { MuscleId, UserSettings } from '../types/fitness'
import type { MuscleStats } from '../utils/analytics'
import { MUSCLES, MUSCLE_LIST } from '../data/muscles'
import { MuscleHeatmap } from './MuscleHeatmap'

interface MuscleRecoveryCockpitProps {
  muscleStats: Record<MuscleId, MuscleStats>
  selectedMuscle: MuscleId | null
  onSelectMuscle: (muscleId: MuscleId | null) => void
  settings: UserSettings
}

type RecoveryFilter = 'all' | 'fatigued' | 'recovering' | 'ready'

function getRecoveryTone(pct: number) {
  if (pct < 60) {
    return {
      bucket: 'fatigued' as const,
      label: '疲劳修复',
      stroke: '#C83E31',
      track: 'rgba(200, 62, 49, 0.14)',
      textCls: 'text-[#C83E31]',
      dotBg: '#C83E31',
    }
  }
  if (pct < 85) {
    return {
      bucket: 'recovering' as const,
      label: '恢复中',
      stroke: '#C99148',
      track: 'rgba(201, 145, 72, 0.16)',
      textCls: 'text-[#B57F39] dark:text-[#DAA65E]',
      dotBg: '#C99148',
    }
  }
  return {
    bucket: 'ready' as const,
    label: '满血可练',
    stroke: '#8D9A43',
    track: 'rgba(141, 154, 67, 0.18)',
    textCls: 'text-[#6E7A2F] dark:text-[#C5C85E]',
    dotBg: '#8D9A43',
  }
}

/** Crisp SVG Circular Readiness Ring (SOMA Biometric Telemetry Style) */
const RecoveryRing: React.FC<{
  percent: number
  size?: number
  strokeWidth?: number
  color: string
  trackColor: string
  textColor?: string
  fontSize?: number
}> = React.memo(
  ({
    percent,
    size = 48,
    strokeWidth = 4.2,
    color,
    trackColor,
    textColor = 'currentColor',
    fontSize = 11,
  }) => {
    const clamped = Math.max(0, Math.min(100, percent))
    const r = (size - strokeWidth) / 2
    const c = 2 * Math.PI * r
    const offset = c - (clamped / 100) * c

    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-all duration-500"
        />
        <text
          x="50%"
          y="51%"
          textAnchor="middle"
          dominantBaseline="central"
          fill={textColor}
          fontSize={fontSize}
          fontWeight="700"
          className="tabular-nums"
        >
          {clamped}%
        </text>
      </svg>
    )
  },
)
RecoveryRing.displayName = 'RecoveryRing'

export const MuscleRecoveryCockpit: React.FC<MuscleRecoveryCockpitProps> = ({
  muscleStats,
  selectedMuscle,
  onSelectMuscle,
  settings,
}) => {
  const isLight = settings.theme !== 'dark'
  const isSoma = settings.theme === 'soma'
  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'
  const [filter, setFilter] = useState<RecoveryFilter>('all')

  const { avgPct, counts, sortedMuscles, cycleDayBars } = useMemo(() => {
    let total = 0
    const bucketCounts = { fatigued: 0, recovering: 0, ready: 0 }
    for (const m of MUSCLE_LIST) {
      const pct = muscleStats[m.id]?.recoveryPercent ?? 100
      total += pct
      if (pct < 60) bucketCounts.fatigued += 1
      else if (pct < 85) bucketCounts.recovering += 1
      else bucketCounts.ready += 1
    }

    // Sort fatigued -> recovering -> ready so muscles still repairing stand out first
    const sorted = [...MUSCLE_LIST].sort((a, b) => {
      const pa = muscleStats[a.id]?.recoveryPercent ?? 100
      const pb = muscleStats[b.id]?.recoveryPercent ?? 100
      if (pa !== pb) return pa - pb
      return Number(b.isMajor) - Number(a.isMajor)
    })

    // Core readiness bars tailored to Chest / Back / Shoulders (or Push/Pull/Legs)
    const groups: { label: string; ids: MuscleId[] }[] =
      settings.preferredSplit === 'chest_back_shoulders'
        ? [
            { label: '胸 + 三头', ids: ['chest', 'triceps'] },
            { label: '背 + 二头', ids: ['back_lats', 'back_upper', 'biceps'] },
            { label: '肩部三束', ids: ['shoulders_front', 'shoulders_side', 'shoulders_rear'] },
          ]
        : [
            { label: '推类肌群', ids: ['chest', 'shoulders_front', 'triceps'] },
            { label: '拉类肌群', ids: ['back_lats', 'back_upper', 'biceps'] },
            { label: '腿臀下肢', ids: ['quads', 'hamstrings', 'glutes'] },
          ]

    const dayBars = groups.map((g) => {
      const avg = Math.round(
        g.ids.reduce((acc, id) => acc + (muscleStats[id]?.recoveryPercent ?? 100), 0) /
          g.ids.length,
      )
      return { label: g.label, pct: avg }
    })

    return {
      avgPct: Math.round(total / MUSCLE_LIST.length),
      counts: bucketCounts,
      sortedMuscles: sorted,
      cycleDayBars: dayBars,
    }
  }, [muscleStats, settings.preferredSplit])

  const filteredMuscles = useMemo(() => {
    if (filter === 'all') return sortedMuscles
    return sortedMuscles.filter((m) => {
      const pct = muscleStats[m.id]?.recoveryPercent ?? 100
      return getRecoveryTone(pct).bucket === filter
    })
  }, [sortedMuscles, filter, muscleStats])

  const selectedStat = selectedMuscle ? muscleStats[selectedMuscle] : null
  const selectedTone = selectedStat ? getRecoveryTone(selectedStat.recoveryPercent) : null

  return (
    <div className="space-y-4">
      {/* 1. High-Visual Biometric Readiness Overview Hero */}
      <section
        className={`rounded-[30px] p-5 text-white ${
          isSoma
            ? 'soma-smoke-panel'
            : 'bg-[#111113] dark:bg-zinc-900 border border-white/10 shadow-[0_18px_40px_-14px_rgba(17,17,19,0.4)]'
        }`}
      >
        <div className="flex items-center gap-4">
          {/* Big Animated Readiness Ring */}
          <div className="relative">
            <RecoveryRing
              percent={avgPct}
              size={84}
              strokeWidth={6}
              color="#E6E482"
              trackColor="rgba(255,255,255,0.14)"
              textColor="#FFFFFF"
              fontSize={20}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className="w-1.5 h-1.5 rounded-full soma-dot-glow" />
                全身肌群综合就绪度
              </div>
              <div className="text-sm font-bold mt-0.5">
                {counts.fatigued > 0
                  ? `${counts.ready} 块满血 · ${counts.fatigued} 块修复中`
                  : counts.recovering > 0
                    ? `${counts.ready} 块满血 · ${counts.recovering} 块恢复中`
                    : '全部 13 块肌群已满血可练'}
              </div>
            </div>

            {/* 3 Core Cycle Group Battery Bars */}
            <div className="space-y-1.5">
              {cycleDayBars.map((bar) => {
                const barColor =
                  bar.pct < 60 ? '#E05245' : bar.pct < 85 ? '#DAA65E' : '#E6E482'
                return (
                  <div key={bar.label} className="grid grid-cols-[58px_1fr_32px] items-center gap-2 text-[11px] tabular-nums">
                    <span className="text-white/75 truncate">{bar.label}</span>
                    <div className="h-1.5 rounded-full bg-white/14 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${bar.pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <span className="text-right font-semibold text-white/95">{bar.pct}%</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Sculpted Front/Back Recovery Anatomy Map */}
      <section className="glass-surface rounded-[30px] p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">全身肌肉恢复热力图</h2>
            <p className={`text-[11px] mt-0.5 ${mutedText}`}>
              点击任意部位，查看剩余恢复时间与就绪状态
            </p>
          </div>
          {selectedMuscle && (
            <button
              type="button"
              onClick={() => onSelectMuscle(null)}
              className="press-scale px-2.5 py-1 rounded-full chip-neutral text-[11px] font-bold"
            >
              取消选中
            </button>
          )}
        </div>

        <MuscleHeatmap
          mode="recovery"
          muscleStats={muscleStats}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={(id) => onSelectMuscle(selectedMuscle === id ? null : id)}
          isLight={isLight}
        />

        {/* Selected Muscle Recovery Telemetry Pill */}
        {selectedMuscle && selectedStat && selectedTone && (
          <div className="mt-4 rounded-[22px] p-4 bg-[#151517] text-white animate-soft-pop">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: selectedTone.dotBg }}
                />
                <span className="font-bold text-sm">{MUSCLES[selectedMuscle].name}</span>
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white/14">
                  {selectedTone.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectMuscle(null)}
                className="p-1 rounded-full bg-white/12 text-white/80"
                aria-label="关闭部位恢复详情"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="rounded-xl p-2 bg-white/8 text-center">
                <span className="text-white/55 block text-[10px]">当前就绪</span>
                <strong>{selectedStat.recoveryPercent}%</strong>
              </div>
              <div className="rounded-xl p-2 bg-white/8 text-center">
                <span className="text-white/55 block text-[10px]">满血倒计时</span>
                <strong>
                  {selectedStat.hoursRemaining > 0 ? `约 ${selectedStat.hoursRemaining}h` : '已满血'}
                </strong>
              </div>
              <div className="rounded-xl p-2 bg-white/8 text-center">
                <span className="text-white/55 block text-[10px]">上次训练</span>
                <strong>
                  {selectedStat.hoursSinceLast !== null ? `${selectedStat.hoursSinceLast}h 前` : '近期未练'}
                </strong>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Filter Pills (4-col equal grid so zero edge clipping at 375px) + Circular Recovery Ring Grid */}
      <section className="space-y-3">
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'all', label: `全部 ${MUSCLE_LIST.length}`, dot: null },
              { id: 'fatigued', label: `修复 ${counts.fatigued}`, dot: '#C83E31' },
              { id: 'recovering', label: `恢复 ${counts.recovering}`, dot: '#C99148' },
              { id: 'ready', label: `满血 ${counts.ready}`, dot: '#8D9A43' },
            ] as const
          ).map((f) => {
            const active = filter === f.id
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`press-scale inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-full text-[11px] font-bold tabular-nums transition ${
                  active
                    ? isLight
                      ? 'bg-[#151517] text-white'
                      : 'bg-white text-[#151517]'
                    : 'glass-surface'
                }`}
              >
                {f.dot && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: f.dot }}
                  />
                )}
                {f.label}
              </button>
            )
          })}
        </div>

        {filteredMuscles.length === 0 ? (
          <div className="glass-surface rounded-[24px] p-6 text-center text-xs text-zinc-500">
            当前分类下没有对应肌群
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {filteredMuscles.map((m) => {
              const stat = muscleStats[m.id]
              const pct = stat?.recoveryPercent ?? 100
              const tone = getRecoveryTone(pct)
              const isPicked = selectedMuscle === m.id

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMuscle(isPicked ? null : m.id)}
                  className={`press-scale rounded-[24px] p-3.5 text-left flex items-center gap-3 transition ${
                    isPicked
                      ? isLight
                        ? 'bg-white ring-2 ring-[#151517] shadow-md'
                        : 'bg-zinc-900 ring-2 ring-white shadow-md'
                      : 'glass-surface'
                  }`}
                >
                  <RecoveryRing
                    percent={pct}
                    size={48}
                    strokeWidth={4.2}
                    color={tone.stroke}
                    trackColor={tone.track}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs truncate">{m.name}</div>
                    <div className={`text-[10px] font-bold mt-0.5 inline-flex items-center gap-1 ${tone.textCls}`}>
                      {stat && stat.hoursRemaining > 0 ? (
                        <>
                          <Clock className="w-2.5 h-2.5 shrink-0" />
                          约 {stat.hoursRemaining}h 满血
                        </>
                      ) : (
                        '已满血可练'
                      )}
                    </div>
                    <div className={`text-[10px] mt-0.5 truncate ${mutedText}`}>
                      {stat?.hoursSinceLast !== null && stat?.hoursSinceLast !== undefined
                        ? `${stat.hoursSinceLast}h 前练过`
                        : '充分休息'}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
