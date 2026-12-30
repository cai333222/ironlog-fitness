import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Check,
  Trash2,
  Clock,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ArrowUpRight,
  Dumbbell,
  Copy,
  X,
  Play,
  Settings,
  LayoutGrid,
  AlertTriangle,
  Sparkles,
  Timer,
  Flame,
} from 'lucide-react'
import type {
  ActiveWorkout,
  Exercise,
  MuscleId,
  PreferredSplit,
  SetType,
  TemplateOverride,
  UserSettings,
  WorkoutSession,
  WorkoutTemplate,
} from '../types/fitness'
import { MUSCLES, getIronRank } from '../data/muscles'
import type { TodayRecommendation } from '../utils/advisor'
import type { CycleStatus } from '../utils/cycle'
import type { DailyChoiceId, DailyChooserSummary } from '../utils/dailyChooser'
import {
  computeMuscleRecovery,
  estimate1RM,
  formatDuration,
  formatRelativeDate,
  getLastExerciseRecord,
  isWorkingSet,
} from '../utils/analytics'
import { computeProgressionTarget } from '../utils/progression'
import { ExercisePickerModal } from './ExercisePickerModal'
import { ExerciseMediaPlayer, ExerciseThumb } from './ExerciseMediaPlayer'
import { MuscleHeatmap } from './MuscleHeatmap'
import { ReorderExercisesSheet } from './ReorderExercisesSheet'
import { WarmupRoutineCard } from './WarmupRoutineCard'
import { WarmupMediaPlayer } from './WarmupMediaPlayer'
import { RankEmblem } from './RankEmblem'
import { buildWarmupRoutineForExercises, type WarmupDrill } from '../data/warmups'
import type { RankStatus, SessionXpGain } from '../utils/progressionRank'
import {
  analyzeWorkoutConflicts,
  formatRestCompact,
  getExerciseRestRecommendation,
  recommendComplementaryExercises,
} from '../utils/workoutCoach'
import {
  SomaBrandMark,
  SomaDotRingGauge,
  SomaHorizonArcGauge,
  SomaRadialCycleDial,
  SomaSineWaveMini,
} from './SomaBiometricWidgets'

interface WorkoutTabProps {
  activeWorkout: ActiveWorkout | null
  sessions: WorkoutSession[]
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  templates: WorkoutTemplate[]
  templateOverrides?: Record<string, TemplateOverride>
  onResetTemplateOverride?: (templateId: string) => void
  settings: UserSettings
  todayRec: TodayRecommendation
  cycleStatus: CycleStatus
  dailyChooser: DailyChooserSummary
  onStartEmpty: () => void
  onStartTemplate: (template: WorkoutTemplate) => void
  onStartWithExercises: (name: string, exerciseIds: string[]) => void
  onUpdateActive: (updated: ActiveWorkout) => void
  onFinishWorkout: () => {
    session: WorkoutSession
    prs: { exerciseName: string; weight: number; reps: number; estimated1RM: number }[]
    xpGain?: SessionXpGain
  } | null
  onCancelWorkout: () => void
  onDeleteSession: (sessionId: string) => void
  onStartRestTimer: (seconds?: number, contextLabel?: string) => void
  onOpenCreateExercise: () => void
  onSaveAsTemplate: (name: string, exerciseIds: string[]) => void
  onOpenSettings: () => void
  onGoToStats?: () => void
  onGoToAdvice?: () => void
  onGoToNutrition?: () => void
  nutritionSummary?: {
    targets: {
      calories: number
      protein: number
      carbs: number
      fat: number
      waterMl: number
      dayModeLabel: string
    }
    totals: {
      calories: number
      protein: number
      carbs: number
      fat: number
    }
    waterMl: number
  }
  rankStatus: RankStatus
  onOpenRank?: () => void
  onOpenRecovery?: () => void
  hasDemoData: boolean
  onClearDemoData: () => void
}

const SET_TYPE_META: Record<SetType, { label: string; short: string; cls: string }> = {
  working: {
    label: '正式组',
    short: '正',
    cls: 'bg-zinc-900/8 text-zinc-800 border-zinc-900/12 dark:bg-white/10 dark:text-zinc-100 dark:border-white/15',
  },
  warmup: {
    label: '热身组',
    short: '热',
    cls: 'bg-zinc-200/80 text-zinc-600 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
  },
  failure: {
    label: '力竭组',
    short: '竭',
    cls: 'bg-[#C83E31]/12 text-[#C83E31] border-[#C83E31]/30',
  },
  drop: {
    label: '递减组',
    short: '减',
    cls: 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900',
  },
}

const SET_TYPE_ORDER: SetType[] = ['working', 'warmup', 'failure', 'drop']

function getStarterTemplateId(split: PreferredSplit): string | null {
  if (split === 'chest_back_shoulders') return 'tpl_cbs_chest'
  if (split === 'ppl') return 'tpl_push'
  if (split === 'upper_lower') return 'tpl_upper'
  if (split === 'fullbody') return 'tpl_fullbody'
  return null
}

const WorkoutClock: React.FC<{ startedAt: number }> = React.memo(({ startedAt }) => {
  const [elapsedMs, setElapsedMs] = useState(() => Math.max(0, Date.now() - startedAt))

  useEffect(() => {
    setElapsedMs(Math.max(0, Date.now() - startedAt))
    const id = window.setInterval(() => {
      setElapsedMs(Math.max(0, Date.now() - startedAt))
    }, 1000)
    return () => window.clearInterval(id)
  }, [startedAt])

  return (
    <span className="inline-flex items-center gap-1 font-semibold">
      <Clock className="w-3.5 h-3.5" />
      {formatDuration(elapsedMs)}
    </span>
  )
})
WorkoutClock.displayName = 'WorkoutClock'

function aggregatePlanMuscles(exerciseIds: string[], exerciseMap: Map<string, Exercise>) {
  const primaryCount = new Map<MuscleId, number>()
  const secondarySet = new Set<MuscleId>()

  for (const id of exerciseIds) {
    const ex = exerciseMap.get(id)
    if (!ex) continue
    primaryCount.set(ex.primaryMuscle, (primaryCount.get(ex.primaryMuscle) ?? 0) + 1)
    for (const sec of ex.secondaryMuscles) {
      secondarySet.add(sec)
    }
  }

  const primaryMuscles = Array.from(primaryCount.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({ id, count }))
  const primaryIdSet = new Set(primaryMuscles.map((p) => p.id))
  const secondaryMuscles = Array.from(secondarySet).filter((id) => !primaryIdSet.has(id))

  return {
    primaryMuscles,
    primaryIds: primaryMuscles.map((p) => p.id),
    secondaryMuscles,
  }
}

export const WorkoutTab: React.FC<WorkoutTabProps> = ({
  activeWorkout,
  sessions,
  exercises,
  exerciseMap,
  templates,
  templateOverrides = {},
  onResetTemplateOverride,
  settings,
  todayRec,
  cycleStatus,
  dailyChooser,
  onStartEmpty,
  onStartTemplate,
  onStartWithExercises,
  onUpdateActive,
  onFinishWorkout,
  onCancelWorkout,
  onDeleteSession,
  onStartRestTimer,
  onOpenCreateExercise,
  onSaveAsTemplate,
  onOpenSettings,
  onGoToStats,
  onGoToAdvice,
  onGoToNutrition,
  nutritionSummary,
  rankStatus,
  onOpenRank,
  onOpenRecovery,
  hasDemoData,
  onClearDemoData,
}) => {
  const isLight = settings.theme !== 'dark'
  const isSoma = settings.theme === 'soma'
  const [pickerOpen, setPickerOpen] = useState(false)
  const [reorderOpen, setReorderOpen] = useState(false)
  const [templateSheetOpen, setTemplateSheetOpen] = useState(false)
  const [previewTemplate, setPreviewTemplate] = useState<WorkoutTemplate | null>(null)
  const [previewOrderIds, setPreviewOrderIds] = useState<string[] | null>(null)
  const [previewReorderMode, setPreviewReorderMode] = useState(false)
  const [previewFocusedExId, setPreviewFocusedExId] = useState<string | null>(null)
  const [previewSelectedMuscle, setPreviewSelectedMuscle] = useState<MuscleId | null>(null)
  const [activeMapPref, setActiveMapPref] = useState<'auto' | 'open' | 'closed'>('auto')
  const [activeSelectedMuscle, setActiveSelectedMuscle] = useState<MuscleId | null>(null)
  const [selectedCycleSlotIdx, setSelectedCycleSlotIdx] = useState<number | null>(null)
  const [selectedChoiceId, setSelectedChoiceId] = useState<DailyChoiceId | null>(null)
  const [splitFilter, setSplitFilter] = useState<string>('全部')
  const [showAllHistory, setShowAllHistory] = useState(false)
  const [expandedProgId, setExpandedProgId] = useState<string | null>(null)
  const [inspectSession, setInspectSession] = useState<WorkoutSession | null>(null)
  const [inspectCuesEx, setInspectCuesEx] = useState<Exercise | null>(null)
  const [inspectCuesTab, setInspectCuesTab] = useState<'muscle' | 'anim'>('muscle')
  const [inspectWarmup, setInspectWarmup] = useState<WarmupDrill | null>(null)
  const [finishSummary, setFinishSummary] = useState<{
    session: WorkoutSession
    prs: { exerciseName: string; weight: number; reps: number; estimated1RM: number }[]
    xpGain?: SessionXpGain
  } | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [templateSavedToast, setTemplateSavedToast] = useState(false)

  const activeWorkoutId = activeWorkout?.id ?? null
  useEffect(() => {
    if (!activeWorkoutId) {
      setActiveMapPref('auto')
      setActiveSelectedMuscle(null)
    }
  }, [activeWorkoutId])

  const handleToggleActiveMuscle = useCallback((id: MuscleId) => {
    setActiveSelectedMuscle((prev) => (prev === id ? null : id))
  }, [])

  const activeExerciseIdsKey = activeWorkout
    ? activeWorkout.exercises.map((e) => e.exerciseId).join(',')
    : ''

  const activePlanMuscles = useMemo(() => {
    if (!activeExerciseIdsKey) {
      return { primaryMuscles: [], primaryIds: [] as MuscleId[], secondaryMuscles: [] as MuscleId[] }
    }
    return aggregatePlanMuscles(activeExerciseIdsKey.split(','), exerciseMap)
  }, [activeExerciseIdsKey, exerciseMap])

  const activeSetShapeKey = activeWorkout
    ? activeWorkout.exercises.map((e) => `${e.exerciseId}:${e.sets.length}`).join('|')
    : ''

  const activeExerciseInsights = useMemo(() => {
    const map = new Map<
      string,
      {
        lastRecord: ReturnType<typeof getLastExerciseRecord>
        progression: ReturnType<typeof computeProgressionTarget>
      }
    >()
    if (!activeSetShapeKey) return map
    for (const token of activeSetShapeKey.split('|')) {
      const [exId, setsStr] = token.split(':')
      if (!exId || map.has(token)) continue
      const ex = exerciseMap.get(exId)
      if (!ex) continue
      const setCount = Math.max(1, parseInt(setsStr || '3', 10))
      map.set(token, {
        lastRecord: getLastExerciseRecord(sessions, ex.id),
        progression: computeProgressionTarget(ex, sessions, settings, setCount),
      })
    }
    return map
  }, [activeSetShapeKey, exerciseMap, sessions, settings])

  const totalAllTimeSets = useMemo(
    () =>
      sessions.reduce(
        (sum, s) => sum + s.exercises.reduce((es, e) => es + e.sets.filter(isWorkingSet).length, 0),
        0,
      ),
    [sessions],
  )
  const rank = useMemo(() => getIronRank(totalAllTimeSets), [totalAllTimeSets])

  const { weekSessionsCount, weekSets } = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 3600 * 1000
    const recent = sessions.filter((s) => s.startedAt >= cutoff)
    const sets = recent.reduce(
      (sum, s) => sum + s.exercises.reduce((es, e) => es + e.sets.filter(isWorkingSet).length, 0),
      0,
    )
    return { weekSessionsCount: recent.length, weekSets: sets }
  }, [sessions])

  const historicalBest1RM = useMemo(() => {
    const best = new Map<string, number>()
    for (const s of sessions) {
      for (const e of s.exercises) {
        for (const set of e.sets) {
          if (!isWorkingSet(set)) continue
          const rm = estimate1RM(set.weight, set.reps)
          if (rm > (best.get(e.exerciseId) ?? 0)) {
            best.set(e.exerciseId, rm)
          }
        }
      }
    }
    return best
  }, [sessions])

  const recoveryMap = useMemo(
    () => computeMuscleRecovery(sessions, exerciseMap),
    [sessions, exerciseMap],
  )

  const avgRecoveryPct = useMemo(() => {
    const vals = Object.values(recoveryMap).map((r) => r.recoveryPercent)
    if (vals.length === 0) return 100
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
  }, [recoveryMap])

  const activeConflicts = useMemo(() => {
    if (!activeWorkout) return []
    return analyzeWorkoutConflicts(activeWorkout.exercises, exerciseMap, exercises, recoveryMap)
  }, [activeWorkout, exerciseMap, exercises, recoveryMap])

  const activeRecommendations = useMemo(() => {
    const addedIds = activeWorkout ? activeWorkout.exercises.map((e) => e.exerciseId) : []
    return recommendComplementaryExercises(
      addedIds,
      exercises,
      exerciseMap,
      recoveryMap,
      cycleStatus,
      3,
    )
  }, [activeWorkout, exercises, exerciseMap, recoveryMap, cycleStatus])

  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'

  // ==================== ACTIVE WORKOUT VIEW ====================
  if (activeWorkout) {
    const totalPlannedSets = activeWorkout.exercises.reduce((sum, ex) => sum + ex.sets.length, 0)
    const completedSetsCount = activeWorkout.exercises.reduce(
      (sum, ex) => sum + ex.sets.filter(isWorkingSet).length,
      0,
    )
    const completedAllSets = activeWorkout.exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
      0,
    )
    const progressPct =
      totalPlannedSets > 0 ? Math.min(100, Math.round((completedAllSets / totalPlannedSets) * 100)) : 0

    const totalVolume = Math.round(
      activeWorkout.exercises.reduce(
        (sum, ex) =>
          sum +
          ex.sets
            .filter(isWorkingSet)
            .reduce((sAcc, set) => sAcc + set.weight * set.reps, 0),
        0,
      ),
    )

    const addExerciseToActive = (ex: Exercise) => {
      const prog = computeProgressionTarget(ex, sessions, settings, 3)
      const defaultWeight = ex.equipment === 'bodyweight' ? 0 : 20
      const defaultReps = settings.targetRepMin || 10
      const newEntry = {
        id: `we_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        exerciseId: ex.id,
        sets: prog
          ? prog.prefillSets.map((ps, i) => ({
              id: `s_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
              weight: ps.weight,
              reps: ps.reps,
              type: 'working' as SetType,
              completed: false,
            }))
          : Array.from({ length: 3 }, (_, i) => ({
              id: `s_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
              weight: defaultWeight,
              reps: defaultReps,
              type: 'working' as SetType,
              completed: false,
            })),
      }
      onUpdateActive({
        ...activeWorkout,
        exercises: [...activeWorkout.exercises, newEntry],
      })
    }

    const resetExerciseToLast = (exEntryId: string, exerciseId: string) => {
      const last = getLastExerciseRecord(sessions, exerciseId)
      if (!last || last.sets.length === 0) return
      const nextExercises = activeWorkout.exercises.map((entry) => {
        if (entry.id !== exEntryId) return entry
        return {
          ...entry,
          sets: entry.sets.map((s, idx) => {
            const ref = last.sets[idx] ?? last.sets[last.sets.length - 1]
            return s.completed ? s : { ...s, weight: ref.weight, reps: ref.reps }
          }),
        }
      })
      onUpdateActive({ ...activeWorkout, exercises: nextExercises })
    }

    const updateSet = (
      exEntryId: string,
      setId: string,
      patch: Partial<{ weight: number; reps: number; type: SetType; completed: boolean }>,
    ) => {
      let completedContext: { ex: Exercise; setType: SetType; reps: number } | null = null
      const nextExercises = activeWorkout.exercises.map((entry) => {
        if (entry.id !== exEntryId) return entry
        const ex = exerciseMap.get(entry.exerciseId)
        return {
          ...entry,
          sets: entry.sets.map((s) => {
            if (s.id !== setId) return s
            const updated = {
              ...s,
              ...patch,
              completedAt: patch.completed ? Date.now() : s.completedAt,
            }
            if (patch.completed === true && ex) {
              completedContext = { ex, setType: updated.type, reps: updated.reps }
            }
            return updated
          }),
        }
      })
      onUpdateActive({ ...activeWorkout, exercises: nextExercises })
      if (patch.completed === true) {
        const ctx = completedContext as { ex: Exercise; setType: SetType; reps: number } | null
        if (settings.smartRestTimer !== false && ctx) {
          const rec = getExerciseRestRecommendation(ctx.ex, ctx.setType, ctx.reps)
          onStartRestTimer(rec.seconds, `${ctx.ex.name} · ${rec.tierLabel}`)
        } else {
          onStartRestTimer(
            settings.defaultRestSeconds,
            ctx ? `${ctx.ex.name} · 固定休息` : undefined,
          )
        }
      }
    }

    const addSet = (exEntryId: string) => {
      const nextExercises = activeWorkout.exercises.map((entry) => {
        if (entry.id !== exEntryId) return entry
        const lastSet = entry.sets[entry.sets.length - 1]
        return {
          ...entry,
          sets: [
            ...entry.sets,
            {
              id: `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              weight: lastSet?.weight ?? 20,
              reps: lastSet?.reps ?? 10,
              type: 'working' as SetType,
              completed: false,
            },
          ],
        }
      })
      onUpdateActive({ ...activeWorkout, exercises: nextExercises })
    }

    const removeSet = (exEntryId: string, setId: string) => {
      const nextExercises = activeWorkout.exercises.map((entry) => {
        if (entry.id !== exEntryId) return entry
        return { ...entry, sets: entry.sets.filter((s) => s.id !== setId) }
      })
      onUpdateActive({ ...activeWorkout, exercises: nextExercises })
    }

    const removeExercise = (exEntryId: string) => {
      onUpdateActive({
        ...activeWorkout,
        exercises: activeWorkout.exercises.filter((e) => e.id !== exEntryId),
      })
    }

    const moveExercise = (fromIndex: number, toIndex: number) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= activeWorkout.exercises.length ||
        toIndex >= activeWorkout.exercises.length
      ) {
        return
      }
      const next = [...activeWorkout.exercises]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      onUpdateActive({ ...activeWorkout, exercises: next })
    }

    const replaceExerciseAt = (replaceIndex: number, replacementEx: Exercise) => {
      if (replaceIndex < 0 || replaceIndex >= activeWorkout.exercises.length) return
      const prevEntry = activeWorkout.exercises[replaceIndex]
      const prog = computeProgressionTarget(
        replacementEx,
        sessions,
        settings,
        Math.max(3, prevEntry.sets.length),
      )
      const defaultWeight = replacementEx.equipment === 'bodyweight' ? 0 : 20
      const defaultReps = settings.targetRepMin || 10
      const newEntry = {
        id: `we_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        exerciseId: replacementEx.id,
        sets: prog
          ? prog.prefillSets.map((ps, i) => ({
              id: `s_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
              weight: ps.weight,
              reps: ps.reps,
              type: 'working' as SetType,
              completed: false,
            }))
          : Array.from({ length: Math.max(3, prevEntry.sets.length) }, (_, i) => ({
              id: `s_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
              weight: defaultWeight,
              reps: defaultReps,
              type: 'working' as SetType,
              completed: false,
            })),
      }
      const next = [...activeWorkout.exercises]
      next[replaceIndex] = newEntry
      onUpdateActive({ ...activeWorkout, exercises: next })
    }

    const toggleWarmupDone = (drillId: string) => {
      const current = activeWorkout.completedWarmupIds ?? []
      const next = current.includes(drillId)
        ? current.filter((id) => id !== drillId)
        : [...current, drillId]
      onUpdateActive({ ...activeWorkout, completedWarmupIds: next })
    }

    const updateWarmupIds = (ids: string[] | undefined) => {
      onUpdateActive({ ...activeWorkout, warmupIds: ids })
    }

    const insertRampUpSets = (entryId: string, sets: { weight: number; reps: number }[]) => {
      const nextExercises = activeWorkout.exercises.map((entry) => {
        if (entry.id !== entryId) return entry
        const rampEntries = sets.map((s, idx) => ({
          id: `wu_s_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          weight: s.weight,
          reps: s.reps,
          type: 'warmup' as SetType,
          completed: false,
        }))
        return { ...entry, sets: [...rampEntries, ...entry.sets] }
      })
      onUpdateActive({ ...activeWorkout, exercises: nextExercises })
    }

    const firstExEntry = activeWorkout.exercises[0]
    const firstExDef = firstExEntry ? exerciseMap.get(firstExEntry.exerciseId) : undefined
    const firstExerciseWarmupInfo =
      firstExEntry && firstExDef
        ? {
            entryId: firstExEntry.id,
            exercise: firstExDef,
            workingWeight:
              firstExEntry.sets.find((s) => s.type !== 'warmup')?.weight ??
              firstExEntry.sets[0]?.weight ??
              0,
            hasWarmupSet: firstExEntry.sets.some((s) => s.type === 'warmup'),
          }
        : null

    const handleFinish = () => {
      const res = onFinishWorkout()
      if (res) setFinishSummary(res)
    }

    return (
      <div className="pb-36">
        {/* Sticky Minimalist Glass Header */}
        <div className="sticky top-0 z-30 px-4 pt-2 safe-top">
          <div className="glass-sheet rounded-[28px] px-4 py-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <img
                  src="/hero-light.jpg"
                  alt=""
                  className="w-8 h-8 rounded-full object-cover border border-black/10 shrink-0"
                />
                <input
                  type="text"
                  value={activeWorkout.name}
                  onChange={(e) => onUpdateActive({ ...activeWorkout, name: e.target.value })}
                  className="text-base font-bold bg-transparent outline-none flex-1 min-w-0 truncate"
                  aria-label="训练标题"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeWorkout.exercises.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setReorderOpen(true)}
                    className="press-scale inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold chip-neutral"
                    aria-label="调整动作顺序"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    调序
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={completedSetsCount === 0}
                  className={`press-scale px-4 py-2 rounded-full text-xs font-bold shrink-0 ${
                    completedSetsCount > 0 ? 'pill-ink' : 'chip-neutral opacity-50 cursor-not-allowed'
                  }`}
                >
                  完成
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] mb-1.5 tabular-nums">
              <WorkoutClock startedAt={activeWorkout.startedAt} />
              <div className="flex items-center gap-3">
                <span className={mutedText}>
                  已完成 <strong className={isLight ? 'text-zinc-900' : 'text-white'}>{completedSetsCount}</strong> 组
                </span>
                <span className={mutedText}>
                  <strong className={isLight ? 'text-zinc-900' : 'text-white'}>{totalVolume}</strong>
                  {settings.unit}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const firstEx = activeWorkout.exercises[0]
                      ? exerciseMap.get(activeWorkout.exercises[0].exerciseId)
                      : undefined
                    if (settings.smartRestTimer !== false && firstEx) {
                      const rec = getExerciseRestRecommendation(firstEx)
                      onStartRestTimer(rec.seconds, `${firstEx.name} · ${rec.tierLabel}`)
                    } else {
                      onStartRestTimer(settings.defaultRestSeconds)
                    }
                  }}
                  className="font-semibold underline underline-offset-2"
                >
                  {settings.smartRestTimer !== false
                    ? '智能组间休'
                    : `${settings.defaultRestSeconds}s 休息`}
                </button>
              </div>
            </div>

            <div className={`h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-zinc-800'}`}>
              <div
                className={`h-full rounded-full transition-all duration-400 ${
                  isLight ? 'bg-[#111113]' : 'bg-white'
                }`}
                style={{ width: `${Math.max(3, progressPct)}%` }}
              />
            </div>

            {completedSetsCount === 0 && activeWorkout.exercises.length > 0 && (
              <p className={`text-[11px] mt-2 ${mutedText}`}>
                {settings.smartRestTimer !== false
                  ? '点每行右侧「✓」打卡后，将按动作类型自动启动科学组间倒计时'
                  : '填好重量与次数，点每行最右侧「✓」即可打卡并自动开始休息倒计时'}
              </p>
            )}
          </div>
        </div>

        {/* Exercise Cards */}
        <div className="px-4 pt-4 space-y-4">
          {activeWorkout.exercises.length === 0 ? (
            <>
              <WarmupRoutineCard
                exerciseIds={[]}
                exerciseMap={exerciseMap}
                cycleStatus={cycleStatus}
                customWarmupIds={activeWorkout.warmupIds}
                completedWarmupIds={activeWorkout.completedWarmupIds ?? []}
                completedWorkingSetsCount={completedSetsCount}
                firstExercise={null}
                unit={settings.unit}
                isLight={isLight}
                onToggleWarmupDone={toggleWarmupDone}
                onUpdateWarmupIds={updateWarmupIds}
                onStartTimer={(sec, label) => onStartRestTimer(sec, label)}
              />
              <div className="glass-surface rounded-[30px] p-8 text-center flex flex-col items-center">
              <img
                src="/hero-light.jpg"
                alt="3D 健身公仔"
                className="w-24 h-24 rounded-full object-cover mb-3 border border-black/8 shadow-sm"
              />
              <div className="font-bold text-base mb-1">挑选今天的第一个动作</div>
              <p className={`text-xs mb-5 max-w-[230px] leading-relaxed ${mutedText}`}>
                内置 62 个常见动作，选中后会自动记录你练到的肌肉部位
              </p>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="press-scale pill-ink px-6 py-3 rounded-full text-sm font-bold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                添加动作
              </button>
              </div>
            </>
          ) : (
            (() => {
              const isMapOpen =
                activeMapPref === 'open' || (activeMapPref === 'auto' && completedSetsCount === 0)
              const visibleEntries = activeSelectedMuscle
                ? activeWorkout.exercises.filter((entry) => {
                    const ex = exerciseMap.get(entry.exerciseId)
                    return (
                      ex &&
                      (ex.primaryMuscle === activeSelectedMuscle ||
                        ex.secondaryMuscles.includes(activeSelectedMuscle))
                    )
                  })
                : activeWorkout.exercises

              return (
                <>
                  {/* Live Active-Workout Target Muscle Map (Shown FIRST before logging sets!) */}
                  <div className="glass-surface rounded-[28px] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#C83E31] shrink-0" />
                          <h3 className="text-xs font-extrabold tracking-tight">本次训练目标肌群</h3>
                          <span className={`text-[11px] font-semibold ${mutedText}`}>
                            · {activePlanMuscles.primaryMuscles.length} 个主练部位
                          </span>
                        </div>
                        {!isMapOpen && (
                          <p className={`text-[11px] mt-1 truncate ${mutedText}`}>
                            {activePlanMuscles.primaryMuscles
                              .map((m) => MUSCLES[m.id].name)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveMapPref(isMapOpen ? 'closed' : 'open')}
                        className="press-scale shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full chip-neutral text-[11px] font-bold"
                      >
                        {isMapOpen ? (
                          <>
                            收起
                            <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            肌群图
                            <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    </div>

                    {isMapOpen && (
                      <div className="mt-3 pt-3 border-t border-black/6 dark:border-white/10">
                        <MuscleHeatmap
                          mode="plan"
                          primaryMuscles={activePlanMuscles.primaryIds}
                          secondaryMuscles={activePlanMuscles.secondaryMuscles}
                          selectedMuscle={activeSelectedMuscle}
                          onSelectMuscle={handleToggleActiveMuscle}
                          svgHeightOverride={194}
                          isLight={isLight}
                        />

                        {/* Interactive Muscle Filter Chips */}
                        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
                          <button
                            type="button"
                            onClick={() => setActiveSelectedMuscle(null)}
                            className={`press-scale px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                              activeSelectedMuscle === null
                                ? isLight
                                  ? 'bg-[#111113] text-white'
                                  : 'bg-white text-[#111113]'
                                : 'chip-neutral'
                            }`}
                          >
                            全部动作 ({activeWorkout.exercises.length})
                          </button>
                          {activePlanMuscles.primaryMuscles.map(({ id, count }) => {
                            const selected = activeSelectedMuscle === id
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() =>
                                  setActiveSelectedMuscle((prev) => (prev === id ? null : id))
                                }
                                className={`press-scale px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition ${
                                  selected
                                    ? 'bg-[#C83E31] text-white'
                                    : 'chip-neutral'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    selected ? 'bg-white' : 'bg-[#C83E31]'
                                  }`}
                                />
                                {MUSCLES[id].name} ×{count}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Pre-Workout Dynamic Warm-up & Joint Activation Checklist */}
                  <WarmupRoutineCard
                    exerciseIds={activeWorkout.exercises.map((e) => e.exerciseId)}
                    exerciseMap={exerciseMap}
                    cycleStatus={cycleStatus}
                    customWarmupIds={activeWorkout.warmupIds}
                    completedWarmupIds={activeWorkout.completedWarmupIds ?? []}
                    completedWorkingSetsCount={completedSetsCount}
                    firstExercise={firstExerciseWarmupInfo}
                    unit={settings.unit}
                    isLight={isLight}
                    onToggleWarmupDone={toggleWarmupDone}
                    onUpdateWarmupIds={updateWarmupIds}
                    onStartTimer={(sec, label) => onStartRestTimer(sec, label)}
                    onInsertRampUpSets={insertRampUpSets}
                  />

                  {/* Live Exercise Conflict & Order Warning Banner */}
                  {activeConflicts.length > 0 && (
                    <div className="rounded-[26px] p-4 border border-[#C83E31]/25 bg-[#C83E31]/[0.06] dark:bg-[#C83E31]/[0.12] space-y-2.5 animate-soft-pop">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#C83E31]">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          检测到 {activeConflicts.length} 项动作冲突 / 顺序提醒
                        </span>
                        <span className={`text-[10px] ${mutedText}`}>可一键优化</span>
                      </div>
                      <div className="space-y-2">
                        {activeConflicts.map((c) => (
                          <div
                            key={c.id}
                            className={`rounded-2xl p-3 space-y-2 ${
                              isLight ? 'bg-white/85' : 'bg-black/30'
                            }`}
                          >
                            <div className="text-xs font-bold leading-snug">{c.title}</div>
                            <p className={`text-[11px] leading-relaxed ${mutedText}`}>{c.detail}</p>
                            {(c.fixReorder || c.fixReplace) && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {c.fixReorder && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      moveExercise(
                                        c.fixReorder!.fromIndex,
                                        c.fixReorder!.toIndex,
                                      )
                                    }
                                    className="press-scale pill-ink px-3 py-1 rounded-full text-[11px] font-bold"
                                  >
                                    {c.fixReorder.buttonLabel}
                                  </button>
                                )}
                                {c.fixReplace && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      replaceExerciseAt(
                                        c.fixReplace!.replaceIndex,
                                        c.fixReplace!.replacementEx,
                                      )
                                    }
                                    className="press-scale pill-ink px-3 py-1 rounded-full text-[11px] font-bold"
                                  >
                                    {c.fixReplace.buttonLabel}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeSelectedMuscle && (
                    <div className="flex items-center justify-between px-1 text-xs">
                      <span className={mutedText}>
                        正在筛选「<strong className={isLight ? 'text-zinc-900' : 'text-white'}>{MUSCLES[activeSelectedMuscle].name}</strong>」相关动作（{visibleEntries.length} 个）
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveSelectedMuscle(null)}
                        className="font-bold text-[#C83E31]"
                      >
                        显示全部
                      </button>
                    </div>
                  )}

                  {visibleEntries.map((entry) => {
                    const ex = exerciseMap.get(entry.exerciseId)
                    if (!ex) return null
                    const fullIdx = activeWorkout.exercises.findIndex((e) => e.id === entry.id)
                    const canReorderInline =
                      activeWorkout.exercises.length > 1 && !activeSelectedMuscle
                    const primary = MUSCLES[ex.primaryMuscle]
                    const restRec = getExerciseRestRecommendation(ex)
                    const cardRestSec =
                      settings.smartRestTimer !== false
                        ? restRec.seconds
                        : settings.defaultRestSeconds
                    const insight = activeExerciseInsights.get(`${ex.id}:${entry.sets.length}`)
                    const lastRecord = insight?.lastRecord ?? null
                    const progression = insight?.progression ?? null
                    const prevBestRm = historicalBest1RM.get(ex.id) ?? 0
                    const doneWorking = entry.sets.filter(isWorkingSet).length
                    const isProgExpanded = expandedProgId === entry.id

                    return (
                      <div key={entry.id} className="glass-surface rounded-[28px] p-4">
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-[11px] font-black tabular-nums shrink-0 ${mutedText}`}
                              >
                                {String(fullIdx + 1).padStart(2, '0')}
                              </span>
                              <h3 className="font-bold text-[15px] truncate">{ex.name}</h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setInspectCuesTab('muscle')
                                  setInspectCuesEx(ex)
                                }}
                                className="press-scale shrink-0 inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full chip-neutral"
                                aria-label="查看目标肌群与动作示范"
                              >
                                <Play className="w-2.5 h-2.5 fill-current" />
                                肌群/示范
                              </button>
                            </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                            isLight ? 'bg-[#111113] text-white' : 'bg-white text-[#111113]'
                          }`}
                        >
                          主: {primary.name}
                        </span>
                        {ex.secondaryMuscles.slice(0, 2).map((sId) => (
                          <span
                            key={sId}
                            className="text-[10px] px-2 py-0.5 rounded-full chip-neutral font-medium"
                          >
                            辅: {MUSCLES[sId].shortName}
                          </span>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            onStartRestTimer(
                              cardRestSec,
                              settings.smartRestTimer !== false
                                ? `${ex.name} · ${restRec.tierLabel}`
                                : `${ex.name} · 固定休息`,
                            )
                          }
                          className="press-scale inline-flex items-center gap-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full chip-neutral tabular-nums"
                          title={
                            settings.smartRestTimer !== false
                              ? `${restRec.tierLabel}：${restRec.reason}`
                              : `点击启动 ${cardRestSec}s 组间休息`
                          }
                        >
                          <Timer className="w-2.5 h-2.5 shrink-0" />
                          休 {formatRestCompact(cardRestSec)}
                        </button>
                        {doneWorking > 0 && (
                          <span className={`text-[11px] font-bold ml-auto tabular-nums ${mutedText}`}>
                            已打 {doneWorking} 组
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {canReorderInline && (
                        <>
                          <button
                            type="button"
                            disabled={fullIdx === 0}
                            onClick={() => moveExercise(fullIdx, fullIdx - 1)}
                            className={`press-scale p-1.5 rounded-full chip-neutral transition ${
                              fullIdx === 0 ? 'opacity-30 cursor-not-allowed' : ''
                            }`}
                            aria-label={`上移 ${ex.name}`}
                            title="上移"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={fullIdx === activeWorkout.exercises.length - 1}
                            onClick={() => moveExercise(fullIdx, fullIdx + 1)}
                            className={`press-scale p-1.5 rounded-full chip-neutral transition ${
                              fullIdx === activeWorkout.exercises.length - 1
                                ? 'opacity-30 cursor-not-allowed'
                                : ''
                            }`}
                            aria-label={`下移 ${ex.name}`}
                            title="下移"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => removeExercise(entry.id)}
                        className="p-1.5 rounded-full text-zinc-400 hover:text-[#C83E31] press-scale"
                        aria-label="删除动作"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Compact 1-Line Progression Pill (Tap to expand detail) */}
                  {progression && settings.progressionMode !== 'off' && (
                    <div
                      className={`mb-3 rounded-2xl px-3 py-2 ${
                        progression.action === 'increase_weight'
                          ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113]'
                          : isLight
                            ? 'bg-[#F3F4F6] text-zinc-800'
                            : 'bg-white/[0.06] text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedProgId(isProgExpanded ? null : entry.id)}
                          className="flex items-center gap-1.5 text-left min-w-0 flex-1"
                        >
                          <span className="text-[11px] font-extrabold truncate">
                            {progression.badge} · 建议 {progression.targetWeight}
                            {settings.unit} × {progression.targetReps}次
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => resetExerciseToLast(entry.id, ex.id)}
                          className={`shrink-0 text-[10px] font-semibold underline underline-offset-2 ${
                            progression.action === 'increase_weight'
                              ? 'text-white/75 dark:text-zinc-700'
                              : mutedText
                          }`}
                        >
                          用上次
                        </button>
                      </div>
                      {isProgExpanded && (
                        <p
                          className={`text-[11px] mt-1.5 pt-1.5 border-t leading-snug ${
                            progression.action === 'increase_weight'
                              ? 'border-white/15 text-white/80 dark:border-black/15 dark:text-zinc-700'
                              : `border-black/8 dark:border-white/10 ${mutedText}`
                          }`}
                        >
                          {progression.reason}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Columns Header */}
                  <div className="grid grid-cols-[34px_1fr_64px_54px_38px] gap-1.5 items-center text-[11px] font-medium text-zinc-400 px-1 mb-1.5">
                    <span className="text-center">组</span>
                    <span>上次参考</span>
                    <span className="text-center">重量({settings.unit})</span>
                    <span className="text-center">次数</span>
                    <span className="text-center">完成</span>
                  </div>

                  <div className="space-y-2">
                    {entry.sets.map((set, idx) => {
                      const typeMeta = SET_TYPE_META[set.type]
                      const prevSet = lastRecord?.sets[idx]
                      const nextType =
                        SET_TYPE_ORDER[(SET_TYPE_ORDER.indexOf(set.type) + 1) % SET_TYPE_ORDER.length]
                      const isLivePR =
                        set.completed &&
                        set.type !== 'warmup' &&
                        prevBestRm > 0 &&
                        estimate1RM(set.weight, set.reps) > prevBestRm + 0.4

                      return (
                        <div
                          key={set.id}
                          className={`grid grid-cols-[34px_1fr_64px_54px_38px] gap-1.5 items-center rounded-2xl p-1.5 transition-colors ${
                            set.completed
                              ? isLight
                                ? 'bg-zinc-900/[0.06] border border-zinc-900/12'
                                : 'bg-white/[0.09] border border-white/15'
                              : 'border border-transparent'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => updateSet(entry.id, set.id, { type: nextType })}
                            className={`press-scale h-8 rounded-xl border text-xs font-bold flex items-center justify-center ${typeMeta.cls}`}
                            title={`当前：${typeMeta.label}，点击切换`}
                          >
                            {set.type === 'working' ? idx + 1 : typeMeta.short}
                          </button>

                          <div className="flex items-center justify-between min-w-0 px-0.5 gap-1">
                            {isLivePR ? (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#C83E31] text-white shrink-0 whitespace-nowrap animate-soft-pop">
                                PR ✦
                              </span>
                            ) : prevSet ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSet(entry.id, set.id, {
                                    weight: prevSet.weight,
                                    reps: prevSet.reps,
                                  })
                                }
                                className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white tabular-nums whitespace-nowrap text-left font-medium"
                                title="点击快速套用上次重量与次数"
                              >
                                {prevSet.weight}×{prevSet.reps}
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-400 tabular-nums">—</span>
                            )}
                            {entry.sets.length > 1 && !set.completed && (
                              <button
                                type="button"
                                onClick={() => removeSet(entry.id, set.id)}
                                className="text-zinc-400 hover:text-[#C83E31] p-0.5 shrink-0"
                                aria-label="删组"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>

                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            value={set.weight === 0 ? '' : set.weight}
                            placeholder="0"
                            onChange={(e) =>
                              updateSet(entry.id, set.id, {
                                weight: Math.max(0, parseFloat(e.target.value) || 0),
                              })
                            }
                            className="input-minimal h-9 w-full rounded-xl text-center text-sm font-bold tabular-nums outline-none"
                          />

                          <input
                            type="number"
                            inputMode="numeric"
                            value={set.reps === 0 ? '' : set.reps}
                            placeholder="0"
                            onChange={(e) =>
                              updateSet(entry.id, set.id, {
                                reps: Math.max(0, parseInt(e.target.value, 10) || 0),
                              })
                            }
                            className="input-minimal h-9 w-full rounded-xl text-center text-sm font-bold tabular-nums outline-none"
                          />

                          <button
                            type="button"
                            onClick={() => updateSet(entry.id, set.id, { completed: !set.completed })}
                            className={`press-scale h-9 w-full rounded-xl flex items-center justify-center transition ${
                              set.completed
                                ? isLight
                                  ? 'bg-[#111113] text-white'
                                  : 'bg-white text-[#111113]'
                                : 'chip-neutral'
                            }`}
                            aria-label="标记本组完成"
                          >
                            <Check className="w-4 h-4 stroke-[2.8]" />
                          </button>
                        </div>
                      )
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => addSet(entry.id)}
                    className="press-scale w-full mt-3 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1 chip-neutral"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    增加一组
                  </button>
                </div>
                    )
                  })}
                </>
              )
            })()
          )}

          {/* Contextual Smart Complementary Exercise Recommendations */}
          {activeRecommendations.length > 0 && (
            <div className="glass-surface rounded-[26px] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                  <Sparkles className="w-3.5 h-3.5 text-[#B5A830]" />
                  {activeWorkout.exercises.length === 0
                    ? `按今日「${cycleStatus.currentSlot.title}」推荐开场动作`
                    : '为你推荐互补动作（无冲突）'}
                </span>
                <span className={`text-[10px] ${mutedText}`}>点 + 一键加入</span>
              </div>
              <div className="space-y-1.5">
                {activeRecommendations.map((rec) => {
                  const recRest = getExerciseRestRecommendation(rec.exercise)
                  return (
                    <div
                      key={rec.exercise.id}
                      className={`rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2.5 ${
                        isLight ? 'bg-black/[0.03]' : 'bg-white/[0.05]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs truncate">{rec.exercise.name}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E6E482]/45 text-[#4A4814] dark:bg-[#E6E482]/20 dark:text-[#E6E482] shrink-0">
                            {rec.tag}
                          </span>
                          <span className={`text-[10px] tabular-nums shrink-0 ${mutedText}`}>
                            休{formatRestCompact(recRest.seconds)}
                          </span>
                        </div>
                        <p className={`text-[11px] mt-0.5 truncate ${mutedText}`}>{rec.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => addExerciseToActive(rec.exercise)}
                        className="press-scale w-8 h-8 rounded-full pill-ink flex items-center justify-center shrink-0"
                        aria-label={`添加推荐动作 ${rec.exercise.name}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Bottom Controls */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="press-scale pill-ink w-full py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              添加训练动作
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              {activeWorkout.exercises.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onSaveAsTemplate(
                      activeWorkout.name || '我的自定义课表',
                      activeWorkout.exercises.map((e) => e.exerciseId),
                    )
                    setTemplateSavedToast(true)
                    setTimeout(() => setTemplateSavedToast(false), 2000)
                  }}
                  className="press-scale py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1 glass-surface"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {templateSavedToast ? '已存为模板 ✓' : '存为模板'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className={`press-scale py-2.5 rounded-full text-xs font-semibold text-[#C83E31] bg-[#C83E31]/10 border border-[#C83E31]/20 ${
                  activeWorkout.exercises.length === 0 ? 'col-span-2' : ''
                }`}
              >
                放弃本次训练
              </button>
            </div>
          </div>
        </div>

        <ExercisePickerModal
          open={pickerOpen}
          exercises={exercises}
          exerciseMap={exerciseMap}
          recoveryMap={recoveryMap}
          cycleStatus={cycleStatus}
          alreadyAddedIds={activeWorkout.exercises.map((e) => e.exerciseId)}
          onSelect={addExerciseToActive}
          onClose={() => setPickerOpen(false)}
          onOpenCreateCustom={() => {
            setPickerOpen(false)
            onOpenCreateExercise()
          }}
          isLight={isLight}
        />

        <ReorderExercisesSheet
          open={reorderOpen}
          entries={activeWorkout.exercises}
          exerciseMap={exerciseMap}
          isLight={isLight}
          onReorder={moveExercise}
          onClose={() => setReorderOpen(false)}
        />

        {inspectCuesEx && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 backdrop-blur-md px-5"
            onClick={() => setInspectCuesEx(null)}
          >
            <div
              className="w-full max-w-sm rounded-[28px] p-5 glass-sheet animate-soft-pop space-y-3.5 max-h-[85dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-base">{inspectCuesEx.name}</h4>
                  <div className={`text-xs font-medium mt-0.5 ${mutedText}`}>
                    主练：{MUSCLES[inspectCuesEx.primaryMuscle].name}
                    {inspectCuesEx.secondaryMuscles.length > 0 &&
                      ` · 协同：${inspectCuesEx.secondaryMuscles.map((id) => MUSCLES[id].name).join('、')}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectCuesEx(null)}
                  className="p-1.5 rounded-full chip-neutral"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 p-1 rounded-full chip-neutral">
                <button
                  type="button"
                  onClick={() => setInspectCuesTab('muscle')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                    inspectCuesTab === 'muscle'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  目标肌群图
                </button>
                <button
                  type="button"
                  onClick={() => setInspectCuesTab('anim')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                    inspectCuesTab === 'anim'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  动作示范动画
                </button>
              </div>

              {inspectCuesTab === 'muscle' ? (
                <div className="rounded-[24px] p-3.5 glass-surface">
                  <MuscleHeatmap
                    mode="exercise"
                    primaryMuscle={inspectCuesEx.primaryMuscle}
                    secondaryMuscles={inspectCuesEx.secondaryMuscles}
                    svgHeightOverride={206}
                    isLight={isLight}
                  />
                </div>
              ) : (
                <ExerciseMediaPlayer exercise={inspectCuesEx} isLight={isLight} />
              )}

              <ul className="space-y-1.5 text-xs leading-relaxed">
                {inspectCuesEx.cues.map((cue, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold tabular-nums">0{i + 1}</span>
                    <span className={mutedText}>{cue}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {confirmCancel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-md px-6">
            <div className="w-full max-w-xs rounded-[28px] p-6 text-center glass-sheet animate-soft-pop">
              <h4 className="font-bold text-base mb-1">放弃本次训练？</h4>
              <p className={`text-xs mb-5 ${mutedText}`}>未保存的组数记录将会清空。</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="press-scale py-2.5 rounded-full text-xs font-bold chip-neutral"
                >
                  继续训练
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmCancel(false)
                    onCancelWorkout()
                  }}
                  className="press-scale py-2.5 rounded-full text-xs font-bold bg-[#C83E31] text-white"
                >
                  确认放弃
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ==================== DECLUTTERED CALM HOME VIEW ====================
  const sortedSessions = [...sessions].sort((a, b) => b.startedAt - a.startedAt)
  const isFirstTimer = sessions.length === 0
  const isFlexibleMode = settings.scheduleMode === 'flexible'
  const isCycleMode = settings.scheduleMode === 'cycle' && settings.preferredSplit !== 'free'

  const activeChoice = isFlexibleMode
    ? dailyChooser.options.find((o) => o.id === selectedChoiceId) ?? dailyChooser.recommendedOption
    : null

  const activeSlotIdx =
    selectedCycleSlotIdx !== null && selectedCycleSlotIdx < cycleStatus.slots.length
      ? selectedCycleSlotIdx
      : cycleStatus.currentSlotIndex
  const displaySlot = cycleStatus.slots[activeSlotIdx] ?? cycleStatus.currentSlot
  const isViewingRestSlot = isCycleMode && displaySlot.templateId === null

  // Pick the ONE clearest next workout based on flexible choice, rolling cycle, or weekly fallback
  const starterId = getStarterTemplateId(settings.preferredSplit)
  const heroTemplate = isFlexibleMode && activeChoice
    ? templates.find((t) => t.id === activeChoice.templateId) ?? templates[0]
    : isCycleMode
      ? isViewingRestSlot
        ? templates.find((t) => t.id === cycleStatus.nextTrainSlot.templateId) ?? templates[0]
        : templates.find((t) => t.id === displaySlot.templateId) ?? templates[0]
      : isFirstTimer
        ? starterId
          ? templates.find((t) => t.id === starterId) ?? null
          : null
        : templates.find((t) => t.id === todayRec.suggestedTemplateId) ?? templates[0]

  const heroBadgeText = isFlexibleMode && activeChoice
    ? activeChoice.status === 'recommended'
      ? `推荐练${activeChoice.shortLabel} · 满血 ${activeChoice.recoveryPct}%`
      : activeChoice.status === 'trained_today'
        ? `今日已练${activeChoice.shortLabel}`
        : activeChoice.status === 'fatigued'
          ? `注意恢复 · ${activeChoice.lastTrainedLabel}（${activeChoice.recoveryPct}%）`
          : activeChoice.status === 'recovering'
            ? `恢复中 ${activeChoice.recoveryPct}% · ${activeChoice.lastTrainedLabel}`
            : `已选${activeChoice.shortLabel} · ${activeChoice.badge}`
    : isCycleMode
      ? isViewingRestSlot
        ? `第 ${displaySlot.index + 1}/${cycleStatus.cycleLength} 天 · 休息恢复日`
        : selectedCycleSlotIdx !== null && selectedCycleSlotIdx !== cycleStatus.currentSlotIndex
          ? `切换预览 · 第 ${displaySlot.index + 1}/${cycleStatus.cycleLength} 天`
          : cycleStatus.trainedToday
            ? `今日已完成「${cycleStatus.currentSlot.shortLabel}」✓`
            : `今日循环 · 第 ${displaySlot.index + 1}/${cycleStatus.cycleLength} 天`
      : isFirstTimer
        ? '为你准备好了'
        : '今日最优安排'

  const heroTitle = isFlexibleMode && activeChoice
    ? `${activeChoice.shortLabel} · ${activeChoice.title}`
    : isCycleMode
      ? isViewingRestSlot
        ? '今日按计划休息 1 天'
        : heroTemplate
          ? heroTemplate.name
          : displaySlot.title
      : isFirstTimer
        ? heroTemplate
          ? `第 1 练 · ${heroTemplate.name}`
          : '第 1 练 · 自由力量训练'
        : heroTemplate
          ? heroTemplate.name
          : '智能推荐训练'

  const heroSub = isFlexibleMode && activeChoice
    ? activeChoice.advice
    : isCycleMode
      ? isViewingRestSlot
        ? `3 连练后休 1 天让肌纤维超量恢复；下一轮将从「${heroTemplate?.name ?? cycleStatus.nextTrainSlot.title}」重启`
        : selectedCycleSlotIdx !== null && selectedCycleSlotIdx !== cycleStatus.currentSlotIndex
          ? heroTemplate?.subtitle ?? `共 ${heroTemplate?.exerciseIds.length ?? 0} 个动作，点下方可先看人体肌群图`
          : cycleStatus.daySummary
      : isFirstTimer
        ? heroTemplate
          ? `已为你配好 ${heroTemplate.exerciseIds.length} 个经典动作，点右下角箭头马上开练`
          : '不固定课表，进健身房想到哪个动作直接添加打卡'
        : todayRec.reason

  const heroTargetText = heroTemplate
    ? Array.from(
        new Set(
          heroTemplate.exerciseIds
            .map((id) => exerciseMap.get(id)?.primaryMuscle)
            .filter(Boolean)
            .map((m) => MUSCLES[m!].name),
        ),
      )
        .slice(0, 3)
        .join(' · ')
    : '自由挑选目标部位'

  const handleHeroStart = () => {
    if (heroTemplate) onStartTemplate(heroTemplate)
    else if (isFirstTimer) onStartEmpty()
    else onStartWithExercises('智能推荐训练', todayRec.suggestedExerciseIds)
  }

  const splitTags = ['全部', '胸背肩', '三分化', '四分化', '全身']
  const filteredTemplates =
    splitFilter === '全部' ? templates : templates.filter((t) => t.tag === splitFilter)
  const visibleHistory = showAllHistory ? sortedSessions : sortedSessions.slice(0, 3)

  const estHeroSets = heroTemplate
    ? heroTemplate.exerciseIds.length * (heroTemplate.defaultSets || 4)
    : 0

  return (
    <div className="px-4 pb-32 safe-top space-y-4">
      {isSoma ? (
        <>
          {/* ==================== SOMA BIOMETRIC EDITORIAL HOME ==================== */}
          <div className="flex items-center justify-between pt-1">
            <SomaBrandMark label="IRONLOG" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenRank ?? onGoToStats}
                className="press-scale glass-surface rounded-full pl-1.5 pr-3 py-1 text-[11px] font-bold tabular-nums text-[#151517] inline-flex items-center gap-1.5"
                title="查看铁馆段位与成长等级"
              >
                <RankEmblem tier={rankStatus.tier} size="xs" />
                <span>{rankStatus.displayRank}</span>
                <span className="text-[10px] font-semibold text-zinc-500">Lv.{rankStatus.level}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="press-scale w-8 h-8 rounded-full glass-surface flex items-center justify-center"
                aria-label="设置与主题切换"
              >
                <Settings className="w-4 h-4 text-[#151517]" />
              </button>
            </div>
          </div>

          {hasDemoData && (
            <div className="glass-surface rounded-full px-4 py-2 flex items-center justify-between gap-2 text-xs">
              <span className={mutedText}>当前正在浏览示例数据</span>
              <button
                type="button"
                onClick={onClearDemoData}
                className="font-bold text-[#C83E31] shrink-0"
              >
                清空并开始自己记
              </button>
            </div>
          )}

          {/* Editorial Light-Weight Title */}
          <div className="pt-0.5">
            <h1 className="text-[30px] font-medium tracking-tight leading-tight text-[#151517]">
              {isFlexibleMode ? '今天想练什么？' : '状态与训练'}
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              {isFlexibleMode
                ? '自由点选目标部位，系统根据你的实际记录实时给建议'
                : isCycleMode
                  ? `${cycleStatus.patternLabel} · 全周期追踪你的训练与肌群状态`
                  : '全天候关注你的力量进度与肌群恢复'}
            </p>
          </div>

          {/* SOMA Photographic Hero Stage + Curved Smoked-Glass Radial Dial + Floating Telemetry Card */}
          <div className="relative rounded-[32px] overflow-hidden bg-[#D9DCE3] shadow-[0_24px_54px_-18px_rgba(24,20,16,0.28)] border border-white/80">
            <img
              src="/hero-soma.jpg"
              alt="SOMA 运动视觉"
              className="absolute inset-0 w-full h-full object-cover object-right-top select-none pointer-events-none"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(232,234,240,0.2) 0%, rgba(28,22,18,0.18) 46%, rgba(22,17,14,0.78) 100%)',
              }}
            />

            <div className="relative z-10 p-4 flex flex-col justify-between gap-3">
              {/* Stage Top Row */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/78 border border-white/90 text-[11px] font-semibold text-[#151517]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C7C347]" />
                  {isFlexibleMode
                    ? dailyChooser.shouldSuggestRest
                      ? `已连练 ${dailyChooser.consecutiveTrainDays} 天 · 适合休息`
                      : dailyChooser.trainedToday
                        ? `今天已练「${dailyChooser.todayTrainedLabel}」✓`
                        : '自由选练 · 无固定排期'
                    : isViewingRestSlot
                      ? '恢复休整日'
                      : `第 ${displaySlot.index + 1}/${cycleStatus.cycleLength} 天 · ${displaySlot.title}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewTemplate(null)
                    setPreviewOrderIds(null)
                    setPreviewReorderMode(false)
                    setPreviewFocusedExId(null)
                    setPreviewSelectedMuscle(null)
                    setTemplateSheetOpen(true)
                  }}
                  className="press-scale soma-smoke-pill rounded-full px-3 py-1 text-[11px] font-semibold text-white/95"
                >
                  全部课表
                </button>
              </div>

              {/* Centerpiece: Free-Choice 4x2 Body-Part Grid OR Cycle Dial */}
              {isFlexibleMode ? (
                <div className="space-y-2 py-0.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {dailyChooser.options.map((opt) => {
                      const isPicked = activeChoice?.id === opt.id
                      const dotColor =
                        opt.status === 'recommended'
                          ? '#E6E482'
                          : opt.status === 'fatigued'
                            ? '#E05245'
                            : opt.status === 'recovering'
                              ? '#E5A854'
                              : opt.status === 'trained_today'
                                ? '#8C8936'
                                : '#A3A86E'
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedChoiceId(opt.id)}
                          className={`press-scale rounded-[16px] px-1.5 py-2 flex flex-col items-center justify-center gap-0.5 border transition ${
                            isPicked
                              ? 'bg-[#E6E482] text-[#151517] border-[#E6E482] shadow-[0_8px_18px_rgba(230,228,130,0.3)]'
                              : 'bg-black/42 text-white border-white/18 hover:bg-black/52'
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: isPicked ? '#151517' : dotColor }}
                            />
                            <span className="text-xs font-extrabold leading-none">
                              {opt.shortLabel}
                            </span>
                          </div>
                          <span
                            className={`text-[9px] font-semibold tabular-nums leading-none mt-0.5 ${
                              isPicked ? 'text-[#151517]/75' : 'text-white/70'
                            }`}
                          >
                            {opt.status === 'recommended'
                              ? '推荐'
                              : opt.status === 'trained_today'
                                ? '已练✓'
                                : `${opt.recoveryPct}%`}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : isCycleMode ? (
                <div className="flex items-center justify-between gap-1 py-1">
                  <div className="min-w-0 pl-1 space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                      CYCLE DIAL
                    </div>
                    <div className="text-[28px] font-light leading-none tabular-nums text-[#151517]">
                      {displaySlot.shortLabel}
                      <span className="text-xs font-medium text-zinc-500 ml-1">
                        /{cycleStatus.cycleLength}天
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 leading-snug max-w-[116px]">
                      点右侧弧形拨盘切换胸/背/肩/休
                    </p>
                  </div>

                  <SomaRadialCycleDial
                    slots={cycleStatus.slots}
                    activeSlotIndex={activeSlotIdx}
                    todaySlotIndex={cycleStatus.currentSlotIndex}
                    completedTrainDaysInRound={cycleStatus.completedTrainDaysInRound}
                    onSelectSlot={setSelectedCycleSlotIdx}
                  />
                </div>
              ) : (
                <div className="h-24" />
              )}

              {/* Floating Warm Bronze Smoked-Glass Telemetry Card (SOMA Signature Widget) */}
              <div className="soma-smoke-panel rounded-[26px] p-4 text-white space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-white/75 mb-1">
                      <span className="w-1.5 h-1.5 rounded-full soma-dot-glow shrink-0" />
                      <span className="truncate">{heroBadgeText}</span>
                    </div>
                    <h2 className="text-[18px] font-semibold tracking-tight leading-snug truncate">
                      {heroTitle}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewOrderIds(null)
                      setPreviewReorderMode(false)
                      if (heroTemplate) {
                        setPreviewTemplate(heroTemplate)
                        setPreviewFocusedExId(null)
                        setPreviewSelectedMuscle(null)
                        setTemplateSheetOpen(true)
                      } else {
                        setPreviewTemplate(null)
                        setTemplateSheetOpen(true)
                      }
                    }}
                    className="press-scale w-8 h-8 rounded-full bg-white/12 border border-white/20 flex items-center justify-center text-white/90 shrink-0"
                    aria-label="查看计划目标肌群"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Metric + Precision Dual Sine Wave */}
                <div className="grid grid-cols-[1fr_118px] gap-3 items-end">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-[28px] font-light leading-none tracking-tight">
                        {heroTemplate?.exerciseIds.length ?? 0}
                      </span>
                      <span className="text-[11px] text-white/65">
                        动作 · 约 {estHeroSets} 组
                      </span>
                    </div>
                    <p className="text-[11px] text-white/75 mt-1.5 truncate">
                      {isViewingRestSlot ? `下轮预告：${heroTargetText}` : heroTargetText}
                    </p>
                  </div>
                  <SomaSineWaveMini />
                </div>

                {isFlexibleMode && activeChoice && (
                  <p className="text-[11px] leading-relaxed text-white/85 pt-0.5">
                    {activeChoice.advice}
                  </p>
                )}

                {/* Action Strip: Preview Muscle Map + Luminous Champagne Start Pill */}
                <div className="grid grid-cols-[1fr_auto] gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewOrderIds(null)
                      setPreviewReorderMode(false)
                      if (heroTemplate) {
                        setPreviewTemplate(heroTemplate)
                        setPreviewFocusedExId(null)
                        setPreviewSelectedMuscle(null)
                        setTemplateSheetOpen(true)
                      } else {
                        setPreviewTemplate(null)
                        setTemplateSheetOpen(true)
                      }
                    }}
                    className="press-scale soma-smoke-pill rounded-full py-2.5 px-3.5 text-xs font-semibold text-white/95 inline-flex items-center justify-between gap-1"
                  >
                    <span>先看肌群图</span>
                    <ChevronRight className="w-3.5 h-3.5 text-white/70" />
                  </button>

                  <button
                    type="button"
                    onClick={handleHeroStart}
                    className="press-scale rounded-full py-2.5 px-5 text-xs font-bold bg-[#E6E482] text-[#151517] shadow-[0_8px_22px_rgba(230,228,130,0.34)] inline-flex items-center gap-1.5 shrink-0"
                    aria-label="开始今日训练"
                  >
                    {isViewingRestSlot ? '提前开练' : '开始训练'}
                    <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Actual Recent 5-Day Training Strip (Flexible Mode) */}
          {isFlexibleMode && (
            <div className="glass-surface rounded-[24px] px-3.5 py-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#151517]">近 5 天实际训练</span>
                <span className="text-zinc-500">
                  {dailyChooser.shouldSuggestRest && dailyChooser.restReason
                    ? `连练 ${dailyChooser.consecutiveTrainDays} 天 · 建议休息`
                    : `推荐今天练「${dailyChooser.recommendedOption.shortLabel}」`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {dailyChooser.recentDays.map((day) => (
                  <div
                    key={day.dateKey}
                    className={`rounded-2xl py-2 px-1 text-center border ${
                      day.isToday
                        ? 'bg-[#111113] text-[#E6E482] border-[#111113]'
                        : day.isRest
                          ? 'bg-black/[0.03] text-zinc-400 border-transparent'
                          : 'bg-white/85 text-[#151517] border-black/[0.06]'
                    }`}
                  >
                    <div className="text-[9px] font-semibold opacity-75">{day.label}</div>
                    <div className="text-xs font-extrabold mt-0.5 truncate">{day.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SOMA 2-Column Precision Telemetry Bento Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onGoToStats}
              className="press-scale glass-surface rounded-[26px] p-4 text-left flex flex-col justify-between min-h-[126px]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-zinc-600">
                <span>本轮进度</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="flex items-center justify-between gap-1 my-1">
                <div className="tabular-nums">
                  <span className="text-[28px] font-light leading-none text-[#151517]">
                    {isCycleMode ? cycleStatus.completedTrainDaysInRound : weekSessionsCount}
                  </span>
                  <span className="text-xs text-zinc-400 ml-0.5">
                    /{isCycleMode ? cycleStatus.trainDaysCount : settings.weeklyGoalDays}天
                  </span>
                </div>
                <SomaDotRingGauge
                  progress={
                    isCycleMode
                      ? cycleStatus.completedTrainDaysInRound / Math.max(1, cycleStatus.trainDaysCount)
                      : weekSessionsCount / Math.max(1, settings.weeklyGoalDays)
                  }
                />
              </div>
              <div className="text-[10px] text-zinc-500 tabular-nums">
                近 7 天累计 {weekSets} 有效组
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenRecovery ?? onGoToAdvice}
              className="press-scale glass-surface rounded-[26px] p-4 text-left flex flex-col justify-between min-h-[126px]"
            >
              <div className="flex items-center justify-between text-xs font-medium text-zinc-600">
                <span>肌群就绪</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </div>
              <div className="flex items-baseline gap-1.5 tabular-nums mt-1">
                <span className="text-[28px] font-light leading-none text-[#151517]">
                  {avgRecoveryPct}
                  <span className="text-sm text-zinc-500">%</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C7C347]" />
                  {avgRecoveryPct >= 85 ? '良好' : '恢复中'}
                </span>
              </div>
              <SomaHorizonArcGauge percent={avgRecoveryPct} />
            </button>
          </div>

          {/* SOMA Signature Daily Nutrition Smoked-Glass Telemetry Card */}
          {nutritionSummary && onGoToNutrition && (
            <button
              type="button"
              onClick={onGoToNutrition}
              className="press-scale soma-smoke-panel w-full rounded-[28px] p-4 text-left text-white space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                    <span className="w-1.5 h-1.5 rounded-full soma-dot-glow shrink-0" />
                    <span>每日营养</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/12 text-[10px] font-semibold text-[#E6E482]">
                      {nutritionSummary.targets.dayModeLabel}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5 mt-1.5 tabular-nums">
                    <span className="text-[28px] font-light leading-none tracking-tight">
                      {nutritionSummary.totals.calories.toLocaleString()}
                    </span>
                    <span className="text-xs text-white/60">
                      / {nutritionSummary.targets.calories.toLocaleString()} kcal
                    </span>
                  </div>
                </div>
                <span className="w-8 h-8 rounded-full bg-white/12 border border-white/20 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4 text-white/90" />
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/12">
                {[
                  {
                    label: '蛋白质',
                    val: nutritionSummary.totals.protein,
                    target: nutritionSummary.targets.protein,
                    color: '#E6E482',
                  },
                  {
                    label: '碳水化合物',
                    val: nutritionSummary.totals.carbs,
                    target: nutritionSummary.targets.carbs,
                    color: 'rgba(255,255,255,0.86)',
                  },
                  {
                    label: '脂肪',
                    val: nutritionSummary.totals.fat,
                    target: nutritionSummary.targets.fat,
                    color: '#E5A854',
                  },
                ].map((m) => {
                  const pct = Math.min(100, Math.round((m.val / Math.max(1, m.target)) * 100))
                  return (
                    <div key={m.label} className="space-y-1 min-w-0">
                      <div className="text-xs font-semibold tabular-nums leading-none">
                        {m.val}g
                        <span className="text-[10px] font-normal text-white/50">/{m.target}g</span>
                      </div>
                      <div className="h-1 rounded-full bg-white/14 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: m.color }}
                        />
                      </div>
                      <div className="text-[10px] text-white/65 truncate">{m.label}</div>
                    </div>
                  )
                })}
              </div>
            </button>
          )}
        </>
      ) : (
        <>
          {/* ==================== GALLERY LIGHT / OBSIDIAN DARK HOME ==================== */}
          <div className="flex items-center justify-between pt-1">
            <div className="pill-ink rounded-full p-1 pr-3.5 inline-flex items-center gap-2">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center ${
                  isLight ? 'bg-white text-[#111113]' : 'bg-[#111113] text-white'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-bold tabular-nums tracking-tight">
                {isCycleMode
                  ? cycleStatus.badgeText
                  : isFirstTimer
                    ? `本周 0/${settings.weeklyGoalDays} 练`
                    : `本周 ${weekSessionsCount}/${settings.weeklyGoalDays} 练 · ${weekSets} 组`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenSettings}
                className="press-scale w-9 h-9 rounded-full glass-surface flex items-center justify-center"
                aria-label="设置与引导"
              >
                <Settings className="w-4 h-4 text-zinc-700 dark:text-zinc-200" />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="press-scale w-9 h-9 rounded-full overflow-hidden border border-black/10 dark:border-white/20 shadow-sm shrink-0"
                aria-label="个人设置"
              >
                <img src="/hero-light.jpg" alt="头像" className="w-full h-full object-cover" />
              </button>
            </div>
          </div>

          {hasDemoData && (
            <div className="glass-surface rounded-full px-4 py-2 flex items-center justify-between gap-2 text-xs">
              <span className={mutedText}>当前正在浏览示例数据</span>
              <button
                type="button"
                onClick={onClearDemoData}
                className="font-bold text-[#C83E31] shrink-0"
              >
                清空并开始自己记
              </button>
            </div>
          )}

          <div>
            <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
              {isCycleMode
                ? `CYCLE · ${cycleStatus.patternLabel}`
                : isFirstTimer
                  ? 'READY TO START'
                  : `LV.${rank.level} · ${rank.title}`}
            </p>
            <h1 className="text-[28px] font-black leading-[1.15] tracking-tight">
              {isCycleMode
                ? isViewingRestSlot
                  ? '今日休整恢复'
                  : `今天练：${displaySlot.title}`
                : isFirstTimer
                  ? '准备开始你的第一次训练'
                  : '今日力量训练'}
            </h1>
          </div>

          {isCycleMode && (
            <div
              className="glass-surface rounded-[24px] p-1.5 grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${cycleStatus.slots.length}, minmax(0, 1fr))`,
              }}
            >
              {cycleStatus.slots.map((slot) => {
                const isSelected = slot.index === activeSlotIdx
                const isTodayAuto = slot.index === cycleStatus.currentSlotIndex
                const isDoneInRound =
                  slot.templateId !== null && slot.index < cycleStatus.completedTrainDaysInRound

                return (
                  <button
                    key={slot.index}
                    type="button"
                    onClick={() => setSelectedCycleSlotIdx(slot.index)}
                    className={`press-scale rounded-[18px] py-2 px-1 flex flex-col items-center justify-center transition relative ${
                      isSelected
                        ? isLight
                          ? 'bg-[#111113] text-white shadow-sm'
                          : 'bg-white text-[#111113] shadow-sm'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold tabular-nums leading-none mb-1 flex items-center gap-0.5 ${
                        isSelected
                          ? isLight
                            ? 'text-white/65'
                            : 'text-zinc-500'
                          : mutedText
                      }`}
                    >
                      D{slot.index + 1}
                      {isDoneInRound && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      {isTodayAuto && !isDoneInRound && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C83E31]" />
                      )}
                    </span>
                    <span className="text-sm font-black leading-none">{slot.shortLabel}</span>
                  </button>
                )
              })}
            </div>
          )}

          <div className="relative rounded-[34px] overflow-hidden min-h-[328px] bg-[#222327] text-white shadow-[0_22px_50px_-14px_rgba(17,17,19,0.36)] flex flex-col justify-between p-5">
            <img
              src="/hero-dark.jpg"
              alt="3D 力量公仔"
              className="absolute inset-0 w-full h-full object-cover object-right select-none pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111113]/92 via-[#111113]/30 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#111113]/70 via-transparent to-transparent pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between">
              <span className="glass-smoke rounded-full px-3 py-1 text-[11px] font-bold text-white">
                {heroBadgeText}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewTemplate(null)
                  setPreviewFocusedExId(null)
                  setPreviewSelectedMuscle(null)
                  setTemplateSheetOpen(true)
                }}
                className="press-scale glass-smoke rounded-full px-3 py-1 text-[11px] font-semibold text-white/90"
              >
                换个计划
              </button>
            </div>

            <div className="relative z-10 pt-20">
              <h2 className="text-[22px] font-black leading-tight tracking-tight max-w-[240px] mb-1.5">
                {heroTitle}
              </h2>
              <p className="text-xs text-white/75 leading-relaxed max-w-[240px] mb-4 line-clamp-2">
                {heroSub}
              </p>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewOrderIds(null)
                    setPreviewReorderMode(false)
                    if (heroTemplate) {
                      setPreviewTemplate(heroTemplate)
                      setPreviewFocusedExId(null)
                      setPreviewSelectedMuscle(null)
                      setTemplateSheetOpen(true)
                    } else {
                      setPreviewTemplate(null)
                      setTemplateSheetOpen(true)
                    }
                  }}
                  className="press-scale flex-1 glass-smoke-dark rounded-full px-4 py-2.5 min-w-0 text-left flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] text-white/65 leading-none mb-1">
                      {isViewingRestSlot ? '下一练预告 · 点击先看肌群图' : '本次练到 · 点击先看肌群图'}
                    </div>
                    <div className="text-xs font-bold text-white truncate">{heroTargetText}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/75 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={handleHeroStart}
                  className="press-scale w-13 h-13 rounded-full bg-white text-[#111113] flex items-center justify-center shadow-[0_10px_25px_rgba(0,0,0,0.35)] shrink-0"
                  aria-label="开始今日训练"
                >
                  <ArrowRight className="w-5 h-5 stroke-[2.4]" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Clean 2-Button Quick Actions Row (Replaces huge 6-card wall on Home!) */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onStartEmpty}
          className="press-scale glass-surface rounded-full py-3 px-4 flex items-center justify-center gap-1.5 text-xs font-bold"
        >
          <Plus className="w-4 h-4" />
          自由选动作练
        </button>
        <button
          type="button"
          onClick={() => {
            setPreviewTemplate(null)
            setPreviewFocusedExId(null)
            setPreviewSelectedMuscle(null)
            setTemplateSheetOpen(true)
          }}
          className="press-scale glass-surface rounded-full py-3 px-4 flex items-center justify-center gap-1.5 text-xs font-bold"
        >
          <LayoutGrid className="w-4 h-4" />
          全部计划 ({templates.length})
        </button>
      </div>

      {/* Gentle 3-Step Beginner Guide (Auto-disappears once first workout is saved!) */}
      {isFirstTimer && (
        <section className="glass-surface rounded-[28px] p-5 space-y-3">
          <h3 className="text-sm font-extrabold tracking-tight">第一次用？3 步就上手</h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <p className={mutedText}>
                <strong className={isLight ? 'text-zinc-900' : 'text-white'}>点上方白色箭头 →</strong>，直接进入已配好的今日训练
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <p className={mutedText}>
                <strong className={isLight ? 'text-zinc-900' : 'text-white'}>做完一组点右侧 ✓</strong>，自动记入组数并启动组间倒计时
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <p className={mutedText}>
                <strong className={isLight ? 'text-zinc-900' : 'text-white'}>点右上角「完成」</strong>，去底部「统计」和「建议」看你的肌群图与加重提示
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Compact Recent History (Top 3 only, expandable) */}
      {sortedSessions.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold tracking-tight">最近记录</h3>
            {sortedSessions.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllHistory((v) => !v)}
                className={`text-xs font-semibold ${mutedText}`}
              >
                {showAllHistory ? '收起' : `查看全部 (${sortedSessions.length}) ›`}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {visibleHistory.map((session) => {
              const workingSets = session.exercises.reduce(
                (acc, e) => acc + e.sets.filter(isWorkingSet).length,
                0,
              )
              const mins = Math.max(1, Math.round((session.endedAt - session.startedAt) / 60000))
              const muscles = Array.from(
                new Set(
                  session.exercises
                    .map((e) => exerciseMap.get(e.exerciseId)?.primaryMuscle)
                    .filter(Boolean)
                    .map((m) => MUSCLES[m!].shortName),
                ),
              ).slice(0, 4)

              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => setInspectSession(session)}
                  className="press-scale w-full text-left px-4 py-3.5 rounded-[22px] glass-surface flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{session.name}</div>
                    <div className={`text-xs mt-0.5 tabular-nums truncate ${mutedText}`}>
                      {workingSets} 组 · {mins} 分钟 · {muscles.join(' / ')}
                    </div>
                  </div>
                  <div className={`text-xs shrink-0 flex items-center gap-0.5 ${mutedText}`}>
                    {formatRelativeDate(session.startedAt)}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Template Picker & Plan Muscle Preview Bottom Sheet */}
      {templateSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => {
            setTemplateSheetOpen(false)
            setPreviewTemplate(null)
            setPreviewFocusedExId(null)
            setPreviewSelectedMuscle(null)
          }}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[88dvh] flex flex-col glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            {previewTemplate ? (
              (() => {
                const effectiveExerciseIds = previewOrderIds ?? previewTemplate.exerciseIds
                const planMuscles = aggregatePlanMuscles(effectiveExerciseIds, exerciseMap)
                const focusedEx = previewFocusedExId
                  ? exerciseMap.get(previewFocusedExId) ?? null
                  : null
                const mapPrimaryIds = focusedEx
                  ? [focusedEx.primaryMuscle]
                  : planMuscles.primaryIds
                const mapSecondaryIds = focusedEx
                  ? focusedEx.secondaryMuscles
                  : planMuscles.secondaryMuscles
                const planExercises = effectiveExerciseIds
                  .map((id) => exerciseMap.get(id))
                  .filter((x): x is Exercise => Boolean(x))
                const totalEstSets = planExercises.length * (previewTemplate.defaultSets || 3)

                const movePreviewExercise = (fromIdx: number, toIdx: number) => {
                  if (toIdx < 0 || toIdx >= effectiveExerciseIds.length) return
                  const next = [...effectiveExerciseIds]
                  const [moved] = next.splice(fromIdx, 1)
                  next.splice(toIdx, 0, moved)
                  setPreviewOrderIds(next)
                }

                return (
                  <>
                    {/* Plan Preview Header */}
                    <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewTemplate(null)
                          setPreviewOrderIds(null)
                          setPreviewReorderMode(false)
                          setPreviewFocusedExId(null)
                          setPreviewSelectedMuscle(null)
                        }}
                        className="press-scale p-1.5 rounded-full chip-neutral shrink-0"
                        aria-label="返回全部计划"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div className="min-w-0 flex-1 text-center">
                        <h3 className="font-bold text-base truncate">{previewTemplate.name}</h3>
                        <p className={`text-[11px] ${mutedText}`}>
                          {previewTemplate.tag} · {planExercises.length} 个动作 · 约 {totalEstSets} 组
                          {templateOverrides[previewTemplate.id] ? ' · 已按诊断优化' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTemplateSheetOpen(false)
                          setPreviewTemplate(null)
                          setPreviewOrderIds(null)
                          setPreviewReorderMode(false)
                        }}
                        className="press-scale p-1.5 rounded-full chip-neutral shrink-0"
                        aria-label="关闭"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Scrollable Body: MUSCLE MAP FIRST! */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                      {/* 1. Prominent Visual Target Muscle Diagram */}
                      {templateOverrides[previewTemplate.id] && (
                        <div className="rounded-2xl px-3.5 py-2.5 glass-surface flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-semibold">
                            <span className="text-[#C83E31] font-bold">已按诊断微调：</span>
                            {templateOverrides[previewTemplate.id].adjustmentNote || '已更新动作与组数'}
                          </span>
                          {onResetTemplateOverride && (
                            <button
                              type="button"
                              onClick={() => {
                                onResetTemplateOverride(previewTemplate.id)
                                setPreviewOrderIds(null)
                                setPreviewTemplate(null)
                              }}
                              className={`shrink-0 text-[11px] font-bold underline underline-offset-2 ${mutedText}`}
                            >
                              恢复默认
                            </button>
                          )}
                        </div>
                      )}
                      <div className="rounded-[26px] p-4 glass-surface">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-extrabold tracking-tight inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#C83E31]" />
                            {focusedEx
                              ? `单动作聚焦：${focusedEx.name}`
                              : '本计划训练肌群分布'}
                          </span>
                          {(focusedEx || previewSelectedMuscle) && (
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewFocusedExId(null)
                                setPreviewSelectedMuscle(null)
                              }}
                              className="text-[11px] font-bold text-[#C83E31] shrink-0"
                            >
                              看全计划
                            </button>
                          )}
                        </div>

                        <MuscleHeatmap
                          mode={focusedEx ? 'exercise' : 'plan'}
                          primaryMuscles={mapPrimaryIds}
                          secondaryMuscles={mapSecondaryIds}
                          selectedMuscle={focusedEx ? null : previewSelectedMuscle}
                          onSelectMuscle={(mId) => {
                            setPreviewFocusedExId(null)
                            setPreviewSelectedMuscle((prev) => (prev === mId ? null : mId))
                          }}
                          svgHeightOverride={202}
                          isLight={isLight}
                        />

                        {/* Target Muscle Summary Chips (Tap to highlight exercises!) */}
                        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3.5 pt-3 border-t border-black/6 dark:border-white/10">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewFocusedExId(null)
                              setPreviewSelectedMuscle(null)
                            }}
                            className={`press-scale px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                              !previewSelectedMuscle && !focusedEx
                                ? isLight
                                  ? 'bg-[#111113] text-white'
                                  : 'bg-white text-[#111113]'
                                : 'chip-neutral'
                            }`}
                          >
                            全部位
                          </button>
                          {planMuscles.primaryMuscles.map(({ id, count }) => {
                            const isPicked = previewSelectedMuscle === id
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => {
                                  setPreviewFocusedExId(null)
                                  setPreviewSelectedMuscle((prev) => (prev === id ? null : id))
                                }}
                                className={`press-scale px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition ${
                                  isPicked ? 'bg-[#C83E31] text-white' : 'chip-neutral'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isPicked ? 'bg-white' : 'bg-[#C83E31]'
                                  }`}
                                />
                                {MUSCLES[id].name} ×{count}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* 1b. Matched Pre-Workout Warm-up Preview Strip */}
                      {(() => {
                        const previewWarmup = buildWarmupRoutineForExercises(
                          effectiveExerciseIds,
                          exerciseMap,
                          cycleStatus,
                        )
                        return (
                          <div className="rounded-[24px] p-3.5 glass-surface space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Flame className="w-3.5 h-3.5 text-[#C83E31] shrink-0" />
                                <span className="text-xs font-extrabold truncate">
                                  练前热身搭配 · {previewWarmup.title}
                                </span>
                              </div>
                              <span className={`text-[10px] font-semibold shrink-0 ${mutedText}`}>
                                约 {previewWarmup.totalMinutes} 分钟
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {previewWarmup.drills.map((drill) => (
                                <button
                                  key={drill.id}
                                  type="button"
                                  onClick={() => setInspectWarmup(drill)}
                                  className="press-scale inline-flex items-center gap-1 px-2.5 py-1 rounded-full chip-neutral text-[11px] font-semibold"
                                >
                                  <span>{drill.name}</span>
                                  <span className={`text-[10px] tabular-nums ${mutedText}`}>
                                    {drill.durationSec}s
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )
                      })()}

                      {/* 2. Exercise List (Tap row to inspect that exercise on the body map!) */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 px-1">
                          <h4 className={`text-xs font-bold ${mutedText}`}>
                            {previewReorderMode
                              ? '点右侧箭头即可调整开练顺序'
                              : '包含动作（点击单个动作可在上方单独高亮）'}
                          </h4>
                          {planExercises.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setPreviewReorderMode((v) => !v)}
                              className={`press-scale shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                                previewReorderMode
                                  ? isLight
                                    ? 'bg-[#111113] text-white'
                                    : 'bg-white text-[#111113]'
                                  : 'chip-neutral'
                              }`}
                            >
                              <ArrowUpDown className="w-3 h-3" />
                              {previewReorderMode ? '完成调序' : '调序'}
                            </button>
                          )}
                        </div>
                        {planExercises.map((ex, idx) => {
                          const isFocused = previewFocusedExId === ex.id
                          const matchesMuscle =
                            !previewSelectedMuscle ||
                            ex.primaryMuscle === previewSelectedMuscle ||
                            ex.secondaryMuscles.includes(previewSelectedMuscle)

                          return (
                            <div
                              key={ex.id}
                              onClick={() => {
                                if (previewReorderMode) return
                                setPreviewSelectedMuscle(null)
                                setPreviewFocusedExId((prev) => (prev === ex.id ? null : ex.id))
                              }}
                              className={`cursor-pointer w-full text-left p-2.5 rounded-[20px] flex items-center gap-3 transition ${
                                isFocused
                                  ? isLight
                                    ? 'bg-[#111113]/[0.06] ring-1.5 ring-[#C83E31]'
                                    : 'bg-white/[0.09] ring-1.5 ring-[#C83E31]'
                                  : 'glass-surface'
                              } ${!matchesMuscle ? 'opacity-35' : ''}`}
                            >
                              <ExerciseThumb exercise={ex} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className={`text-[10px] font-bold tabular-nums ${mutedText}`}>
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="font-bold text-sm truncate">{ex.name}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C83E31]/12 text-[#C83E31]">
                                    主: {MUSCLES[ex.primaryMuscle].name}
                                  </span>
                                  {ex.secondaryMuscles.slice(0, 2).map((sId) => (
                                    <span
                                      key={sId}
                                      className="text-[10px] px-1.5 py-0.5 rounded-full chip-neutral"
                                    >
                                      辅: {MUSCLES[sId].shortName}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              {previewReorderMode ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      movePreviewExercise(idx, idx - 1)
                                    }}
                                    className={`press-scale w-8 h-8 rounded-full flex items-center justify-center chip-neutral ${
                                      idx === 0 ? 'opacity-30 cursor-not-allowed' : ''
                                    }`}
                                    aria-label={`上移 ${ex.name}`}
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === planExercises.length - 1}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      movePreviewExercise(idx, idx + 1)
                                    }}
                                    className={`press-scale w-8 h-8 rounded-full flex items-center justify-center chip-neutral ${
                                      idx === planExercises.length - 1
                                        ? 'opacity-30 cursor-not-allowed'
                                        : ''
                                    }`}
                                    aria-label={`下移 ${ex.name}`}
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setInspectCuesTab('anim')
                                    setInspectCuesEx(ex)
                                  }}
                                  className="press-scale shrink-0 inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-full chip-neutral text-[10px] font-bold"
                                  aria-label={`查看${ex.name}示范动画`}
                                >
                                  <Play className="w-2.5 h-2.5 fill-current" />
                                  动画
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Sticky Bottom Start CTA */}
                    <div className="p-4 border-t border-black/6 dark:border-white/10 safe-bottom">
                      <button
                        type="button"
                        onClick={() => {
                          const tpl: WorkoutTemplate = {
                            ...previewTemplate,
                            exerciseIds: effectiveExerciseIds,
                          }
                          setTemplateSheetOpen(false)
                          setPreviewTemplate(null)
                          setPreviewOrderIds(null)
                          setPreviewReorderMode(false)
                          setPreviewFocusedExId(null)
                          setPreviewSelectedMuscle(null)
                          onStartTemplate(tpl)
                        }}
                        className="press-scale pill-ink w-full py-3.5 rounded-full text-sm font-bold flex items-center justify-center gap-2"
                      >
                        开始这份计划
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )
              })()
            ) : (
              <>
                <div className="p-4 border-b border-black/6 dark:border-white/10">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-base">选择训练计划</h3>
                      <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                        点击任意计划，先看对应人体肌群分布再开练
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTemplateSheetOpen(false)}
                      className="p-1.5 rounded-full chip-neutral"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {splitTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSplitFilter(tag)}
                        className={`press-scale px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                          splitFilter === tag
                            ? isLight
                              ? 'bg-[#111113] text-white'
                              : 'bg-white text-[#111113]'
                            : 'chip-neutral'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 safe-bottom">
                  {filteredTemplates.map((tpl) => {
                    const planMuscles = aggregatePlanMuscles(tpl.exerciseIds, exerciseMap)
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setPreviewTemplate(tpl)
                          setPreviewOrderIds(null)
                          setPreviewReorderMode(false)
                          setPreviewFocusedExId(null)
                          setPreviewSelectedMuscle(null)
                        }}
                        className="press-scale w-full text-left p-4 rounded-[24px] glass-surface flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-sm truncate">{tpl.name}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full chip-neutral shrink-0">
                              {tpl.tag}
                            </span>
                            {templateOverrides[tpl.id] && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C83E31]/12 text-[#C83E31] shrink-0">
                                已调优
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 mb-1.5">
                            {planMuscles.primaryMuscles.slice(0, 4).map(({ id }) => (
                              <span
                                key={id}
                                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C83E31]/10 text-[#C83E31]"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-[#C83E31]" />
                                {MUSCLES[id].name}
                              </span>
                            ))}
                          </div>
                          <div className={`text-[11px] truncate ${mutedText}`}>
                            {tpl.exerciseIds.length} 个动作 · 点击查看人体肌群图
                          </div>
                        </div>
                        <span className="w-9 h-9 rounded-full chip-neutral flex items-center justify-center shrink-0">
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Exercise Muscle & 3D Animation Quick Modal (for Plan Preview on Home) */}
      {inspectCuesEx && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 backdrop-blur-md px-5"
          onClick={() => setInspectCuesEx(null)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] p-5 glass-sheet animate-soft-pop space-y-3.5 max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base">{inspectCuesEx.name}</h4>
                <div className={`text-xs font-medium mt-0.5 ${mutedText}`}>
                  主练：{MUSCLES[inspectCuesEx.primaryMuscle].name}
                  {inspectCuesEx.secondaryMuscles.length > 0 &&
                    ` · 协同：${inspectCuesEx.secondaryMuscles.map((id) => MUSCLES[id].name).join('、')}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectCuesEx(null)}
                className="p-1.5 rounded-full chip-neutral"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-full chip-neutral">
              <button
                type="button"
                onClick={() => setInspectCuesTab('muscle')}
                className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                  inspectCuesTab === 'muscle'
                    ? isLight
                      ? 'bg-[#111113] text-white'
                      : 'bg-white text-[#111113]'
                    : mutedText
                }`}
              >
                目标肌群图
              </button>
              <button
                type="button"
                onClick={() => setInspectCuesTab('anim')}
                className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                  inspectCuesTab === 'anim'
                    ? isLight
                      ? 'bg-[#111113] text-white'
                      : 'bg-white text-[#111113]'
                    : mutedText
                }`}
              >
                动作示范动画
              </button>
            </div>

            {inspectCuesTab === 'muscle' ? (
              <div className="rounded-[24px] p-3.5 glass-surface">
                <MuscleHeatmap
                  mode="exercise"
                  primaryMuscle={inspectCuesEx.primaryMuscle}
                  secondaryMuscles={inspectCuesEx.secondaryMuscles}
                  svgHeightOverride={206}
                  isLight={isLight}
                />
              </div>
            ) : (
              <ExerciseMediaPlayer exercise={inspectCuesEx} isLight={isLight} />
            )}

            <ul className="space-y-1.5 text-xs leading-relaxed">
              {inspectCuesEx.cues.map((cue, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-bold tabular-nums">0{i + 1}</span>
                  <span className={mutedText}>{cue}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Warm-up Drill Quick Inspection Modal (from Plan Preview) */}
      {inspectWarmup && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 backdrop-blur-md px-5"
          onClick={() => setInspectWarmup(null)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] p-5 glass-sheet animate-soft-pop space-y-3.5 max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-bold text-base truncate">{inspectWarmup.name}</h4>
                <div className={`text-xs font-medium mt-0.5 ${mutedText}`}>
                  {inspectWarmup.focusArea} · {inspectWarmup.prescription}（{inspectWarmup.durationSec}s）
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectWarmup(null)}
                className="p-1.5 rounded-full chip-neutral shrink-0"
                aria-label="关闭热身详情"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <WarmupMediaPlayer drill={inspectWarmup} isLight={isLight} />

            <div className="flex flex-wrap items-center gap-1">
              <span className={`text-[11px] font-semibold ${mutedText}`}>目标预热：</span>
              {inspectWarmup.targetMuscles.map((mId) => (
                <span
                  key={mId}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full chip-neutral"
                >
                  {MUSCLES[mId].name}
                </span>
              ))}
            </div>

            <ul className="space-y-1.5 text-xs leading-relaxed">
              {inspectWarmup.cues.map((cue, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-bold tabular-nums">0{i + 1}</span>
                  <span className={mutedText}>{cue}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Session Detail Sheet */}
      {inspectSession && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setInspectSession(null)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[82dvh] flex flex-col glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">{inspectSession.name}</h3>
                <p className={`text-xs ${mutedText}`}>
                  {new Date(inspectSession.startedAt).toLocaleString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectSession(null)}
                className="p-1.5 rounded-full chip-neutral"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {inspectSession.exercises.map((entry) => {
                const ex = exerciseMap.get(entry.exerciseId)
                const primary = ex ? MUSCLES[ex.primaryMuscle] : null
                return (
                  <div key={entry.id} className="rounded-2xl p-3.5 glass-surface">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm">{ex?.name ?? entry.exerciseId}</span>
                      {primary && (
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full chip-neutral font-semibold">
                          {primary.name}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 text-xs tabular-nums">
                      {entry.sets.map((s, idx) => (
                        <div key={s.id} className={`flex items-center justify-between ${mutedText}`}>
                          <span>
                            第 {idx + 1} 组 ({SET_TYPE_META[s.type].label})
                          </span>
                          <span className={isLight ? 'text-zinc-900 font-bold' : 'text-white font-bold'}>
                            {s.weight}
                            {settings.unit} × {s.reps} 次
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="p-4 border-t border-black/6 dark:border-white/10 grid grid-cols-2 gap-2.5 safe-bottom">
              <button
                type="button"
                onClick={() => {
                  const ids = inspectSession.exercises.map((e) => e.exerciseId)
                  const name = inspectSession.name
                  setInspectSession(null)
                  onStartWithExercises(name, ids)
                }}
                className="press-scale pill-ink py-3 rounded-full text-xs font-bold"
              >
                再练一次
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSession(inspectSession.id)
                  setInspectSession(null)
                }}
                className="press-scale py-3 rounded-full text-xs font-bold text-[#C83E31] bg-[#C83E31]/10"
              >
                删除此记录
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Workout Finish Modal */}
      {finishSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-5 backdrop-blur-md"
          onClick={() => setFinishSummary(null)}
        >
          <div
            className="w-full max-w-sm rounded-[34px] overflow-hidden glass-sheet animate-soft-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-44 bg-[#F4F4F6] flex items-center justify-center overflow-hidden">
              <img src="/hero-light.jpg" alt="完成训练" className="w-44 h-44 object-cover" />
            </div>

            <div className="p-5 -mt-6 relative z-10">
              <div className="bg-[#111113] text-white rounded-[24px] py-3.5 px-2 grid grid-cols-3 divide-x divide-white/15 text-center shadow-lg mb-4 tabular-nums">
                <div>
                  <div className="text-base font-black">
                    {finishSummary.session.exercises.reduce(
                      (acc, e) => acc + e.sets.filter(isWorkingSet).length,
                      0,
                    )}
                  </div>
                  <div className="text-[10px] text-white/60">正式组</div>
                </div>
                <div>
                  <div className="text-base font-black">{finishSummary.session.exercises.length}</div>
                  <div className="text-[10px] text-white/60">动作数</div>
                </div>
                <div>
                  <div className="text-base font-black">
                    {Math.max(
                      1,
                      Math.round(
                        (finishSummary.session.endedAt - finishSummary.session.startedAt) / 60000,
                      ),
                    )}
                    m
                  </div>
                  <div className="text-[10px] text-white/60">用时</div>
                </div>
              </div>

              <h3 className="text-lg font-black text-center mb-1">训练完成</h3>
              <p className={`text-xs text-center mb-4 ${mutedText}`}>{finishSummary.session.name}</p>

              {/* XP & Rank Progression Gain Card */}
              {finishSummary.xpGain && (
                <div className="rounded-2xl p-3.5 bg-[#111113] text-white mb-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RankEmblem
                        tier={finishSummary.xpGain.afterTier}
                        division={
                          finishSummary.xpGain.afterTier.id === 'legend'
                            ? '★'
                            : (finishSummary.xpGain.afterRank.split(' ')[1] as 'III' | 'II' | 'I')
                        }
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {finishSummary.xpGain.afterRank} · Lv.{finishSummary.xpGain.afterLevel}
                        </div>
                        <div className="text-[10px] text-white/65 tabular-nums">
                          {finishSummary.xpGain.afterNextDivisionLabel
                            ? `距「${finishSummary.xpGain.afterNextDivisionLabel}」还差 ${finishSummary.xpGain.afterXpToNext} XP`
                            : '已达巅峰段位'}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#E6E482] text-[#151517] text-xs font-black tabular-nums shrink-0">
                      +{finishSummary.xpGain.totalGained} XP
                    </span>
                  </div>

                  {(finishSummary.xpGain.promotedRank || finishSummary.xpGain.leveledUp) && (
                    <div className="rounded-xl px-2.5 py-1.5 bg-[#E6E482]/15 border border-[#E6E482]/35 text-[11px] font-bold text-[#E6E482] text-center">
                      {finishSummary.xpGain.promotedRank
                        ? `段位晋升！${finishSummary.xpGain.beforeRank} → ${finishSummary.xpGain.afterRank}`
                        : `等级提升！Lv.${finishSummary.xpGain.beforeLevel} → Lv.${finishSummary.xpGain.afterLevel}`}
                    </div>
                  )}

                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E6E482] transition-all duration-500"
                      style={{ width: `${Math.max(6, finishSummary.xpGain.afterDivisionProgressPct)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-white/65 tabular-nums">
                    <span>打卡 +{finishSummary.xpGain.baseSessionXp}</span>
                    <span>· 正式组 +{finishSummary.xpGain.setsXp}</span>
                    {finishSummary.xpGain.prXp > 0 && (
                      <span className="text-[#E6E482] font-bold">
                        · PR +{finishSummary.xpGain.prXp}
                      </span>
                    )}
                    {finishSummary.xpGain.warmupXp > 0 && (
                      <span>· 热身 +{finishSummary.xpGain.warmupXp}</span>
                    )}
                  </div>
                </div>
              )}

              {finishSummary.prs.length > 0 && (
                <div className="rounded-2xl p-3.5 bg-[#111113]/[0.05] dark:bg-white/[0.06] mb-4">
                  <div className="text-[11px] font-bold text-[#C83E31] mb-1.5">
                    NEW PR · 刷新个人纪录
                  </div>
                  <div className="space-y-1 text-xs">
                    {finishSummary.prs.map((pr, i) => (
                      <div key={i} className="flex justify-between font-semibold">
                        <span>{pr.exerciseName}</span>
                        <span className="tabular-nums">
                          {pr.weight}
                          {settings.unit} × {pr.reps}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setFinishSummary(null)}
                className="press-scale pill-ink w-full py-3.5 rounded-full font-bold text-sm"
              >
                收下成果
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
