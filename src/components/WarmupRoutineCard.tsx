import React, { useMemo, useState } from 'react'
import {
  Flame,
  Check,
  ChevronDown,
  ChevronUp,
  Timer,
  SlidersHorizontal,
  X,
  RotateCcw,
  Plus,
} from 'lucide-react'
import type { Exercise } from '../types/fitness'
import {
  WARMUP_CATEGORIES,
  WARMUP_DRILLS,
  WARMUP_MAP,
  buildWarmupRoutineForExercises,
  computeRampUpSets,
  type WarmupCategory,
  type WarmupDrill,
} from '../data/warmups'
import { MUSCLES } from '../data/muscles'
import type { CycleStatus } from '../utils/cycle'
import { WarmupMediaPlayer, WarmupThumb } from './WarmupMediaPlayer'

interface WarmupRoutineCardProps {
  exerciseIds: string[]
  exerciseMap: Map<string, Exercise>
  cycleStatus?: CycleStatus
  customWarmupIds?: string[]
  completedWarmupIds: string[]
  completedWorkingSetsCount: number
  firstExercise?: {
    entryId: string
    exercise: Exercise
    workingWeight: number
    hasWarmupSet: boolean
  } | null
  unit: 'kg' | 'lb'
  isLight: boolean
  onToggleWarmupDone: (drillId: string) => void
  onUpdateWarmupIds: (ids: string[] | undefined) => void
  onStartTimer: (seconds: number, label: string) => void
  onInsertRampUpSets?: (entryId: string, sets: { weight: number; reps: number }[]) => void
}

export const WarmupRoutineCard: React.FC<WarmupRoutineCardProps> = ({
  exerciseIds,
  exerciseMap,
  cycleStatus,
  customWarmupIds,
  completedWarmupIds,
  completedWorkingSetsCount,
  firstExercise,
  unit,
  isLight,
  onToggleWarmupDone,
  onUpdateWarmupIds,
  onStartTimer,
  onInsertRampUpSets,
}) => {
  const [openPref, setOpenPref] = useState<'auto' | 'open' | 'closed'>('auto')
  const [expandedDrillId, setExpandedDrillId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerCategory, setPickerCategory] = useState<WarmupCategory | 'all'>('all')

  const matchedPlan = useMemo(
    () => buildWarmupRoutineForExercises(exerciseIds, exerciseMap, cycleStatus),
    [exerciseIds, exerciseMap, cycleStatus],
  )

  const activeDrills: WarmupDrill[] = useMemo(() => {
    if (customWarmupIds && customWarmupIds.length > 0) {
      return customWarmupIds
        .map((id) => WARMUP_MAP.get(id))
        .filter((d): d is WarmupDrill => Boolean(d))
    }
    return matchedPlan.drills
  }, [customWarmupIds, matchedPlan.drills])

  const completedSet = useMemo(() => new Set(completedWarmupIds), [completedWarmupIds])
  const doneCount = activeDrills.filter((d) => completedSet.has(d.id)).length
  const totalCount = activeDrills.length
  const allDone = totalCount > 0 && doneCount >= totalCount
  const totalMin = Math.max(
    2,
    Math.round(activeDrills.reduce((sum, d) => sum + d.durationSec, 0) / 60),
  )

  const isExpanded =
    openPref === 'open' || (openPref === 'auto' && !allDone && completedWorkingSetsCount === 0)

  const rampSets = useMemo(() => {
    if (!firstExercise) return []
    return computeRampUpSets(firstExercise.exercise, firstExercise.workingWeight, unit)
  }, [firstExercise, unit])

  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

  const filteredAllDrills = useMemo(() => {
    if (pickerCategory === 'all') return WARMUP_DRILLS
    return WARMUP_DRILLS.filter((d) => d.category === pickerCategory)
  }, [pickerCategory])

  const toggleDrillInRoutine = (drillId: string) => {
    const currentIds = activeDrills.map((d) => d.id)
    if (currentIds.includes(drillId)) {
      if (currentIds.length <= 1) return
      onUpdateWarmupIds(currentIds.filter((id) => id !== drillId))
    } else {
      onUpdateWarmupIds([...currentIds, drillId])
    }
  }

  return (
    <>
      <div className="glass-surface rounded-[28px] p-4 space-y-3">
        {/* Header Row */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOpenPref(isExpanded ? 'closed' : 'open')}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                allDone
                  ? 'bg-[#6F732E] text-white'
                  : isLight
                    ? 'bg-[#111113] text-[#E6E482]'
                    : 'bg-white text-[#111113]'
              }`}
            >
              {allDone ? <Check className="w-4 h-4 stroke-[2.8]" /> : <Flame className="w-4 h-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold tracking-tight truncate">
                  练前热身 · {matchedPlan.title}
                </span>
              </div>
              <p className={`text-[11px] mt-0.5 truncate tabular-nums ${mutedText}`}>
                {allDone
                  ? `已完成 ${doneCount}/${totalCount} · 关节就绪`
                  : `${doneCount}/${totalCount} 完成 · 约 ${totalMin} 分钟`}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="press-scale inline-flex items-center gap-1 px-2.5 py-1 rounded-full chip-neutral text-[10px] font-bold"
              title="更换或增减练前热身动作"
            >
              <SlidersHorizontal className="w-3 h-3" />
              调整
            </button>
            <button
              type="button"
              onClick={() => setOpenPref(isExpanded ? 'closed' : 'open')}
              className="press-scale inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full chip-neutral text-[11px] font-bold"
              aria-label={isExpanded ? '收起练前热身' : '展开练前热身'}
            >
              {isExpanded ? (
                <>
                  收起
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  热身
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div
          className={`h-1 rounded-full overflow-hidden ${isLight ? 'bg-black/[0.06]' : 'bg-white/10'}`}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              allDone ? 'bg-[#6F732E]' : isLight ? 'bg-[#111113]' : 'bg-[#E6E482]'
            }`}
            style={{ width: `${Math.max(doneCount > 0 ? 8 : 0, progressPct)}%` }}
          />
        </div>

        {/* Expanded Interactive Checklist */}
        {isExpanded && (
          <div className="space-y-2 pt-0.5">
            <p className={`text-[11px] leading-snug px-0.5 ${mutedText}`}>
              {matchedPlan.subtitle}
            </p>
            {activeDrills.map((drill, idx) => {
              const checked = completedSet.has(drill.id)
              const detailOpen = expandedDrillId === drill.id
              return (
                <div
                  key={drill.id}
                  className={`rounded-[22px] border transition-colors ${
                    checked
                      ? isLight
                        ? 'bg-zinc-900/[0.04] border-zinc-900/10'
                        : 'bg-white/[0.06] border-white/12'
                      : isLight
                        ? 'bg-white/70 border-black/[0.06]'
                        : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="p-2.5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleWarmupDone(drill.id)}
                      className={`press-scale w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition ${
                        checked
                          ? 'bg-[#6F732E] text-white'
                          : isLight
                            ? 'bg-white border border-black/15 text-zinc-400'
                            : 'bg-white/10 border border-white/20 text-zinc-400'
                      }`}
                      aria-label={`${checked ? '取消完成' : '打卡完成'} ${drill.name}`}
                    >
                      {checked ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : (
                        <span className="text-[10px] font-bold tabular-nums">{idx + 1}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedDrillId(detailOpen ? null : drill.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <WarmupThumb drill={drill} isLight={isLight} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-xs font-bold truncate ${
                              checked ? 'line-through opacity-60' : ''
                            }`}
                          >
                            {drill.name}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                              drill.phase === 'activation'
                                ? 'bg-[#C83E31]/10 text-[#C83E31]'
                                : isLight
                                  ? 'bg-[#6F732E]/12 text-[#575B22]'
                                  : 'bg-[#E6E482]/15 text-[#E6E482]'
                            }`}
                          >
                            {drill.focusArea}
                          </span>
                          <span className={`text-[10px] font-semibold tabular-nums ${mutedText}`}>
                            {drill.prescription}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartTimer(drill.durationSec, `热身计时 · ${drill.name}`)}
                      className="press-scale shrink-0 inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-full chip-neutral text-[10px] font-bold tabular-nums"
                      title={`启动 ${drill.durationSec} 秒热身倒计时`}
                    >
                      <Timer className="w-3 h-3" />
                      {drill.durationSec}s
                    </button>
                  </div>

                  {/* Expanded 3D Warm-up Video & Coaching Cues */}
                  {detailOpen && (
                    <div
                      className={`px-3 pb-3 pt-2 border-t space-y-2.5 ${
                        isLight ? 'border-black/[0.06]' : 'border-white/[0.08]'
                      }`}
                    >
                      <WarmupMediaPlayer drill={drill} isLight={isLight} compact />
                      <div className="flex flex-wrap items-center gap-1">
                        <span className={`text-[10px] font-semibold ${mutedText}`}>预热肌群：</span>
                        {drill.targetMuscles.map((mId) => (
                          <span
                            key={mId}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full chip-neutral"
                          >
                            {MUSCLES[mId].name}
                          </span>
                        ))}
                      </div>
                      <ul className="space-y-1 text-[11px] leading-relaxed">
                        {drill.cues.map((cue, cIdx) => (
                          <li key={cIdx} className="flex gap-1.5">
                            <span className="font-bold tabular-nums opacity-60">0{cIdx + 1}</span>
                            <span className={mutedText}>{cue}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            })}

            {/* Phase 2 Helper: 1-Tap Ramp-Up Warm-up Sets for First Working Exercise */}
            {firstExercise && onInsertRampUpSets && (
              <div
                className={`rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 ${
                  isLight ? 'bg-black/[0.04]' : 'bg-white/[0.06]'
                }`}
              >
                {firstExercise.hasWarmupSet ? (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#575B22] dark:text-[#E6E482]">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      已为首项「{firstExercise.exercise.name}」配置热身组 (W)，打卡后自动短休 45s
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold truncate">
                        首项空杆/递增热身组 · {firstExercise.exercise.name}
                      </div>
                      <div className={`text-[10px] mt-0.5 tabular-nums ${mutedText}`}>
                        {rampSets
                          .map((s) =>
                            s.weight > 0 ? `${s.weight}${unit}×${s.reps}` : `自重×${s.reps}`,
                          )
                          .join(' → ')}{' '}
                        （不计入正式容量）
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInsertRampUpSets(firstExercise.entryId, rampSets)}
                      className="press-scale pill-ink shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold"
                    >
                      <Plus className="w-3 h-3" />
                      插入热身组
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customize Warm-ups Drawer */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[84dvh] flex flex-col glass-sheet animate-soft-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base">调整练前热身动作</h3>
                  <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                    共 {WARMUP_DRILLS.length} 个动态热身，当前已选 {activeDrills.length} 个
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {customWarmupIds && (
                    <button
                      type="button"
                      onClick={() => onUpdateWarmupIds(undefined)}
                      className="press-scale inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full chip-neutral text-[11px] font-bold"
                    >
                      <RotateCcw className="w-3 h-3" />
                      默认
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    className="p-1.5 rounded-full chip-neutral"
                    aria-label="关闭热身选择"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setPickerCategory('all')}
                  className={`press-scale shrink-0 px-3 py-1 rounded-full text-xs font-bold ${
                    pickerCategory === 'all'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : 'chip-neutral'
                  }`}
                >
                  全部
                </button>
                {WARMUP_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPickerCategory(cat.id)}
                    className={`press-scale shrink-0 px-3 py-1 rounded-full text-xs font-bold ${
                      pickerCategory === cat.id
                        ? isLight
                          ? 'bg-[#111113] text-white'
                          : 'bg-white text-[#111113]'
                        : 'chip-neutral'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2 safe-bottom">
              {filteredAllDrills.map((drill) => {
                const selected = activeDrills.some((d) => d.id === drill.id)
                return (
                  <button
                    key={drill.id}
                    type="button"
                    onClick={() => toggleDrillInRoutine(drill.id)}
                    className={`press-scale w-full text-left p-2.5 rounded-[22px] border flex items-center gap-3 transition ${
                      selected
                        ? isLight
                          ? 'bg-zinc-900/[0.05] border-[#111113]/30'
                          : 'bg-white/[0.09] border-white/30'
                        : 'glass-surface border-transparent'
                    }`}
                  >
                    <WarmupThumb drill={drill} isLight={isLight} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs truncate">{drill.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full chip-neutral shrink-0">
                          {drill.categoryLabel}
                        </span>
                      </div>
                      <div className={`text-[10px] mt-1 truncate ${mutedText}`}>
                        {drill.focusArea} · {drill.prescription} · {drill.durationSec}s
                      </div>
                    </div>
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                        selected ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113]' : 'chip-neutral'
                      }`}
                    >
                      {selected ? <Check className="w-3.5 h-3.5 stroke-[2.8]" /> : <Plus className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
