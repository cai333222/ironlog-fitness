import { useEffect, useMemo, useRef, useState } from 'react'
import { Dumbbell, BarChart3, Sparkles, BookOpen, Utensils } from 'lucide-react'
import type {
  ActiveWorkout,
  AppState,
  Exercise,
  FoodItem,
  MealLogEntry,
  NutritionProfile,
  SetType,
  UserSettings,
  WorkoutSession,
  WorkoutTemplate,
} from './types/fitness'
import { BUILTIN_EXERCISES } from './data/exercises'
import { BUILTIN_TEMPLATES } from './data/templates'
import { createDemoSessions } from './data/demoData'
import { loadAppState, saveAppState } from './utils/storage'
import { buildExerciseMap, detectSessionPRs } from './utils/analytics'
import { computeProgressionTarget } from './utils/progression'
import { generateTrainingAdvice } from './utils/advisor'
import { AmbientBackground } from './components/AmbientBackground'
import { OnboardingFlow } from './components/OnboardingFlow'
import { WorkoutTab } from './components/WorkoutTab'
import { NutritionTab } from './components/NutritionTab'
import { StatsTab } from './components/StatsTab'
import { AdviceTab } from './components/AdviceTab'
import { LibraryTab } from './components/LibraryTab'
import { RestTimerBar } from './components/RestTimerBar'
import { CreateExerciseModal } from './components/CreateExerciseModal'
import { SettingsModal } from './components/SettingsModal'
import {
  DEFAULT_NUTRITION_PROFILE,
  computeDailyNutritionTargets,
  getDateKey,
  isDateATrainingDay,
  sumMealLogsForDate,
} from './utils/nutrition'
import { computeRankStatus, computeSessionXpGain } from './utils/progressionRank'

type TabId = 'workout' | 'nutrition' | 'stats' | 'advice' | 'library'

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState())
  const [tab, setTab] = useState<TabId>('workout')
  const [restEndTime, setRestEndTime] = useState<number | null>(null)
  const [restDuration, setRestDuration] = useState<number>(90)
  const [restContextLabel, setRestContextLabel] = useState<string | null>(null)
  const [createExOpen, setCreateExOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openRecoverySignal, setOpenRecoverySignal] = useState(0)
  const [openRankSignal, setOpenRankSignal] = useState(0)

  const handleOpenRecoveryView = () => {
    setOpenRecoverySignal((n) => n + 1)
    setTab('stats')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenRankView = () => {
    setOpenRankSignal((n) => n + 1)
    setTab('stats')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const latestStateRef = useRef(state)
  latestStateRef.current = state

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveAppState(state)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [state])

  useEffect(() => {
    const flush = () => saveAppState(latestStateRef.current)
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', flush)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  useEffect(() => {
    const html = document.documentElement
    const theme = state.settings.theme
    html.classList.toggle('soma', theme === 'soma')
    html.classList.toggle('light', theme === 'light')
    html.classList.toggle('dark', theme === 'dark')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute(
        'content',
        theme === 'dark' ? '#0D0D0F' : theme === 'soma' ? '#E6E8ED' : '#F6F6F7',
      )
    }
  }, [state.settings.theme])

  const allExercises = useMemo(
    () => [...state.customExercises, ...BUILTIN_EXERCISES],
    [state.customExercises],
  )

  const exerciseMap = useMemo(() => buildExerciseMap(allExercises), [allExercises])

  const allTemplates = useMemo(() => {
    const overrides = state.templateOverrides ?? {}
    return [...state.customTemplates, ...BUILTIN_TEMPLATES].map((tpl) => {
      const ov = overrides[tpl.id]
      if (!ov) return tpl
      return {
        ...tpl,
        exerciseIds: ov.exerciseIds,
        defaultSets: ov.defaultSets ?? tpl.defaultSets,
      }
    })
  }, [state.customTemplates, state.templateOverrides])

  const adviceReport = useMemo(
    () =>
      generateTrainingAdvice(
        state.sessions,
        allExercises,
        exerciseMap,
        allTemplates,
        state.settings,
      ),
    [state.sessions, allExercises, exerciseMap, allTemplates, state.settings],
  )

  const hasDemoData = useMemo(() => state.sessions.some((s) => s.isDemo), [state.sessions])

  const buildInitialWorkoutExercises = (exerciseIds: string[], defaultSets = 3) => {
    return exerciseIds
      .filter((id) => exerciseMap.has(id))
      .map((exId, eIdx) => {
        const ex = exerciseMap.get(exId)!
        const prog = computeProgressionTarget(ex, state.sessions, state.settings, defaultSets)
        if (prog && prog.prefillSets.length > 0) {
          return {
            id: `we_${Date.now()}_${eIdx}`,
            exerciseId: exId,
            sets: prog.prefillSets.map((ps, sIdx) => ({
              id: `s_${Date.now()}_${eIdx}_${sIdx}`,
              weight: ps.weight,
              reps: ps.reps,
              type: 'working' as SetType,
              completed: false,
            })),
          }
        }
        const fallbackWeight = ex.equipment === 'bodyweight' ? 0 : 20
        const fallbackReps = state.settings.targetRepMin || 10
        return {
          id: `we_${Date.now()}_${eIdx}`,
          exerciseId: exId,
          sets: Array.from({ length: Math.min(defaultSets, 5) }, (_, sIdx) => ({
            id: `s_${Date.now()}_${eIdx}_${sIdx}`,
            weight: fallbackWeight,
            reps: fallbackReps,
            type: 'working' as SetType,
            completed: false,
          })),
        }
      })
  }

  const handleStartEmpty = () => {
    const active: ActiveWorkout = {
      id: `wk_${Date.now()}`,
      name: `${new Date().getMonth() + 1}月${new Date().getDate()}日 力量训练`,
      startedAt: Date.now(),
      exercises: [],
    }
    setState((prev) => ({ ...prev, activeWorkout: active }))
    setTab('workout')
  }

  const handleStartTemplate = (tpl: WorkoutTemplate) => {
    const active: ActiveWorkout = {
      id: `wk_${Date.now()}`,
      name: tpl.name,
      startedAt: Date.now(),
      exercises: buildInitialWorkoutExercises(tpl.exerciseIds, tpl.defaultSets),
    }
    setState((prev) => ({ ...prev, activeWorkout: active }))
    setTab('workout')
  }

  const handleStartWithExercises = (name: string, exerciseIds: string[]) => {
    const active: ActiveWorkout = {
      id: `wk_${Date.now()}`,
      name,
      startedAt: Date.now(),
      exercises: buildInitialWorkoutExercises(exerciseIds, 3),
    }
    setState((prev) => ({ ...prev, activeWorkout: active }))
    setTab('workout')
  }

  const handleFinishWorkout = () => {
    const aw = state.activeWorkout
    if (!aw) return null

    const cleanedExercises = aw.exercises
      .map((entry) => ({
        ...entry,
        sets: entry.sets.filter((s) => s.completed),
      }))
      .filter((entry) => entry.sets.length > 0)

    if (cleanedExercises.length === 0) return null

    const session: WorkoutSession = {
      id: `ses_${Date.now()}`,
      name: aw.name.trim() || '力量训练',
      startedAt: aw.startedAt,
      endedAt: Date.now(),
      exercises: cleanedExercises,
      note: aw.note,
      warmupsCompleted: aw.completedWarmupIds?.length ?? 0,
    }

    const prs = detectSessionPRs(session, state.sessions, exerciseMap)
    const xpGain = computeSessionXpGain(session, prs.length, rankStatus.totalXp)

    setState((prev) => ({
      ...prev,
      sessions: [session, ...prev.sessions],
      activeWorkout: null,
    }))
    setRestEndTime(null)
    return { session, prs, xpGain }
  }

  const handleCancelWorkout = () => {
    setState((prev) => ({ ...prev, activeWorkout: null }))
    setRestEndTime(null)
  }

  const handleStartRestTimer = (seconds?: number, contextLabel?: string) => {
    const dur = seconds ?? state.settings.defaultRestSeconds
    setRestDuration(dur)
    setRestContextLabel(contextLabel ?? null)
    setRestEndTime(Date.now() + dur * 1000)
  }

  const handleAdjustRestTimer = (deltaSec: number) => {
    setRestEndTime((prev) => {
      if (!prev) return null
      const next = prev + deltaSec * 1000
      return Math.max(Date.now() + 3000, next)
    })
    setRestDuration((prev) => Math.max(15, prev + deltaSec))
  }

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }))
  }

  const handleCreateCustomExercise = (ex: Exercise) => {
    setState((prev) => ({
      ...prev,
      customExercises: [ex, ...prev.customExercises],
    }))
  }

  const nutritionProfile: NutritionProfile = useMemo(
    () => ({
      ...DEFAULT_NUTRITION_PROFILE,
      ...(state.nutritionProfile ?? {}),
    }),
    [state.nutritionProfile],
  )

  const rankStatus = useMemo(
    () =>
      computeRankStatus(
        state.sessions,
        exerciseMap,
        state.mealLogs ?? [],
        state.waterLogs ?? {},
        nutritionProfile,
        state.settings,
      ),
    [
      state.sessions,
      exerciseMap,
      state.mealLogs,
      state.waterLogs,
      nutritionProfile,
      state.settings,
    ],
  )

  const todayNutritionSummary = useMemo(() => {
    const todayKey = getDateKey()
    const isTrain = isDateATrainingDay(
      todayKey,
      state.sessions,
      Boolean(state.activeWorkout),
      adviceReport.cycleStatus,
    )
    const targets = computeDailyNutritionTargets(nutritionProfile, state.settings, isTrain)
    const totals = sumMealLogsForDate(state.mealLogs ?? [], todayKey)
    const waterMl = state.waterLogs?.[todayKey] ?? 0
    return { targets, totals, waterMl }
  }, [
    nutritionProfile,
    state.settings,
    state.sessions,
    state.activeWorkout,
    state.mealLogs,
    state.waterLogs,
    adviceReport.cycleStatus,
  ])

  const handleUpdateNutritionProfile = (patch: Partial<NutritionProfile>) => {
    setState((prev) => ({
      ...prev,
      nutritionProfile: {
        ...DEFAULT_NUTRITION_PROFILE,
        ...(prev.nutritionProfile ?? {}),
        ...patch,
      },
    }))
  }

  const handleAddMealLog = (entry: Omit<MealLogEntry, 'id' | 'createdAt'>) => {
    const newItem: MealLogEntry = {
      ...entry,
      id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    }
    setState((prev) => ({
      ...prev,
      mealLogs: [newItem, ...(prev.mealLogs ?? [])],
    }))
  }

  const handleDeleteMealLog = (id: string) => {
    setState((prev) => ({
      ...prev,
      mealLogs: (prev.mealLogs ?? []).filter((m) => m.id !== id),
    }))
  }

  const handleUpdateWater = (dateKey: string, deltaMl: number) => {
    setState((prev) => {
      const current = prev.waterLogs?.[dateKey] ?? 0
      const next = Math.max(0, Math.min(8000, current + deltaMl))
      return {
        ...prev,
        waterLogs: {
          ...(prev.waterLogs ?? {}),
          [dateKey]: next,
        },
      }
    })
  }

  const handleAddCustomFood = (food: FoodItem) => {
    setState((prev) => ({
      ...prev,
      customFoods: [food, ...(prev.customFoods ?? [])],
    }))
  }

  const handleSaveAsTemplate = (name: string, exerciseIds: string[]) => {
    const uniqueIds = Array.from(new Set(exerciseIds))
    const newTpl: WorkoutTemplate = {
      id: `tpl_custom_${Date.now()}`,
      name,
      subtitle: '我的自定义训练组合',
      tag: '自定义',
      exerciseIds: uniqueIds,
      defaultSets: 4,
      isCustom: true,
    }
    setState((prev) => ({
      ...prev,
      customTemplates: [newTpl, ...prev.customTemplates],
    }))
  }

  const handleApplyTemplateAdjustment = (
    templateId: string,
    exerciseIds: string[],
    defaultSets?: number,
    adjustmentNote?: string,
  ) => {
    setState((prev) => ({
      ...prev,
      templateOverrides: {
        ...(prev.templateOverrides ?? {}),
        [templateId]: {
          exerciseIds,
          defaultSets,
          adjustmentNote,
          updatedAt: Date.now(),
        },
      },
    }))
  }

  const handleResetTemplateOverride = (templateId: string) => {
    setState((prev) => {
      const next = { ...(prev.templateOverrides ?? {}) }
      delete next[templateId]
      return { ...prev, templateOverrides: next }
    })
  }

  const highAdviceCount =
    state.sessions.length > 0
      ? adviceReport.items.filter((i) => i.severity === 'high').length
      : 0
  const isLight = state.settings.theme !== 'dark'

  const handleLoadDemo = () => {
    setState((prev) => ({
      ...prev,
      sessions: [...createDemoSessions(), ...prev.sessions.filter((s) => !s.isDemo)],
    }))
  }

  // First-time calm 2-step onboarding
  if (!state.settings.onboardingDone) {
    return (
      <div
        className={`min-h-dvh w-full relative isolate transition-colors ${
          isLight ? 'text-[#111113]' : 'text-zinc-100'
        }`}
      >
        <AmbientBackground theme={state.settings.theme} />
        <div className="relative z-10">
          <OnboardingFlow
            initialDays={state.settings.weeklyGoalDays}
            initialSplit={state.settings.preferredSplit}
            initialScheduleMode={state.settings.scheduleMode}
            initialCycleRestDays={state.settings.cycleRestDays}
            onComplete={({
              scheduleMode,
              cycleTrainDays,
              cycleRestDays,
              weeklyGoalDays,
              preferredSplit,
              withDemo,
            }) => {
              setState((prev) => ({
                ...prev,
                sessions: withDemo
                  ? [...createDemoSessions(), ...prev.sessions.filter((s) => !s.isDemo)]
                  : prev.sessions.filter((s) => !s.isDemo),
                settings: {
                  ...prev.settings,
                  scheduleMode,
                  cycleTrainDays,
                  cycleRestDays,
                  weeklyGoalDays,
                  preferredSplit,
                  onboardingDone: true,
                },
              }))
              setTab('workout')
            }}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      className={`min-h-dvh w-full relative isolate transition-colors ${
        isLight ? 'text-[#111113]' : 'text-zinc-100'
      }`}
    >
      <AmbientBackground theme={state.settings.theme} />

      <main className="max-w-md mx-auto min-h-dvh relative">
        {(tab === 'workout' || state.activeWorkout !== null) && (
          <div className={tab === 'workout' ? '' : 'hidden'}>
            <WorkoutTab
              activeWorkout={state.activeWorkout}
              sessions={state.sessions}
              exercises={allExercises}
              exerciseMap={exerciseMap}
              templates={allTemplates}
              templateOverrides={state.templateOverrides ?? {}}
              onResetTemplateOverride={handleResetTemplateOverride}
              settings={state.settings}
              todayRec={adviceReport.today}
              cycleStatus={adviceReport.cycleStatus}
              dailyChooser={adviceReport.dailyChooser}
              onStartEmpty={handleStartEmpty}
              onStartTemplate={handleStartTemplate}
              onStartWithExercises={handleStartWithExercises}
              onUpdateActive={(aw) => setState((prev) => ({ ...prev, activeWorkout: aw }))}
              onFinishWorkout={handleFinishWorkout}
              onCancelWorkout={handleCancelWorkout}
              onDeleteSession={(id) =>
                setState((prev) => ({
                  ...prev,
                  sessions: prev.sessions.filter((s) => s.id !== id),
                }))
              }
              onStartRestTimer={handleStartRestTimer}
              onOpenCreateExercise={() => setCreateExOpen(true)}
              onSaveAsTemplate={handleSaveAsTemplate}
              onOpenSettings={() => setSettingsOpen(true)}
              onGoToStats={() => setTab('stats')}
              onGoToAdvice={() => setTab('advice')}
              onGoToNutrition={() => {
                setTab('nutrition')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              nutritionSummary={todayNutritionSummary}
              rankStatus={rankStatus}
              onOpenRank={handleOpenRankView}
              onOpenRecovery={handleOpenRecoveryView}
              hasDemoData={hasDemoData}
              onClearDemoData={() =>
                setState((prev) => ({
                  ...prev,
                  sessions: prev.sessions.filter((s) => !s.isDemo),
                }))
              }
            />
          </div>
        )}

        {tab === 'nutrition' && (
          <NutritionTab
            profile={nutritionProfile}
            mealLogs={state.mealLogs ?? []}
            waterLogs={state.waterLogs ?? {}}
            customFoods={state.customFoods ?? []}
            sessions={state.sessions}
            hasActiveWorkout={Boolean(state.activeWorkout)}
            cycleStatus={adviceReport.cycleStatus}
            settings={state.settings}
            onUpdateProfile={handleUpdateNutritionProfile}
            onAddMealLog={handleAddMealLog}
            onDeleteMealLog={handleDeleteMealLog}
            onUpdateWater={handleUpdateWater}
            onAddCustomFood={handleAddCustomFood}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {tab === 'stats' && (
          <StatsTab
            sessions={state.sessions}
            exercises={allExercises}
            exerciseMap={exerciseMap}
            settings={state.settings}
            rankStatus={rankStatus}
            openRecoverySignal={openRecoverySignal}
            openRankSignal={openRankSignal}
            onToggleSecondary={() =>
              handleUpdateSettings({
                countSecondaryMuscles: !state.settings.countSecondaryMuscles,
              })
            }
            onStartMuscleWorkout={handleStartWithExercises}
            onGoToWorkout={() => setTab('workout')}
            onLoadDemo={handleLoadDemo}
          />
        )}

        {tab === 'advice' && (
          <AdviceTab
            report={adviceReport}
            sessions={state.sessions}
            exerciseMap={exerciseMap}
            templates={allTemplates}
            templateOverrides={state.templateOverrides ?? {}}
            settings={state.settings}
            onApplyTemplateAdjustment={handleApplyTemplateAdjustment}
            onResetTemplateOverride={handleResetTemplateOverride}
            onGoToWorkout={() => setTab('workout')}
            onOpenRecovery={handleOpenRecoveryView}
            onLoadDemo={handleLoadDemo}
          />
        )}

        {tab === 'library' && (
          <LibraryTab
            exercises={allExercises}
            settings={state.settings}
            onOpenCreate={() => setCreateExOpen(true)}
            onDeleteCustom={(id) =>
              setState((prev) => ({
                ...prev,
                customExercises: prev.customExercises.filter((e) => e.id !== id),
              }))
            }
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      <RestTimerBar
        targetEndTime={restEndTime}
        totalDurationSec={restDuration}
        contextLabel={restContextLabel}
        onAdjust={handleAdjustRestTimer}
        onDismiss={() => {
          setRestEndTime(null)
          setRestContextLabel(null)
        }}
        isLight={isLight}
      />

      {/* Minimalist Frosted Glass Floating Bottom Dock */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 px-4 pb-3 safe-bottom pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto">
          <div className="glass-dock rounded-full p-1.5 grid grid-cols-5 gap-0.5">
            <DockButton
              active={tab === 'workout'}
              isLight={isLight}
              label={state.activeWorkout ? '训练中' : '训练'}
              icon={<Dumbbell className="w-[18px] h-[18px]" />}
              dot={Boolean(state.activeWorkout)}
              onClick={() => setTab('workout')}
            />
            <DockButton
              active={tab === 'nutrition'}
              isLight={isLight}
              label="饮食"
              icon={<Utensils className="w-[18px] h-[18px]" />}
              onClick={() => setTab('nutrition')}
            />
            <DockButton
              active={tab === 'stats'}
              isLight={isLight}
              label="统计"
              icon={<BarChart3 className="w-[18px] h-[18px]" />}
              onClick={() => setTab('stats')}
            />
            <DockButton
              active={tab === 'advice'}
              isLight={isLight}
              label="建议"
              icon={<Sparkles className="w-[18px] h-[18px]" />}
              badge={highAdviceCount > 0 ? highAdviceCount : undefined}
              onClick={() => setTab('advice')}
            />
            <DockButton
              active={tab === 'library'}
              isLight={isLight}
              label="动作库"
              icon={<BookOpen className="w-[18px] h-[18px]" />}
              onClick={() => setTab('library')}
            />
          </div>
        </div>
      </nav>

      <CreateExerciseModal
        open={createExOpen}
        onClose={() => setCreateExOpen(false)}
        onCreate={handleCreateCustomExercise}
        isLight={isLight}
      />

      <SettingsModal
        open={settingsOpen}
        state={state}
        exerciseMap={exerciseMap}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onImportState={(next) => setState(next)}
        onLoadDemo={handleLoadDemo}
        onClearDemo={() =>
          setState((prev) => ({
            ...prev,
            sessions: prev.sessions.filter((s) => !s.isDemo),
          }))
        }
        onReplayOnboarding={() => {
          setSettingsOpen(false)
          handleUpdateSettings({ onboardingDone: false })
        }}
        hasDemoData={hasDemoData}
      />
    </div>
  )
}

function DockButton({
  active,
  isLight,
  label,
  icon,
  dot,
  badge,
  onClick,
}: {
  active: boolean
  isLight: boolean
  label: string
  icon: React.ReactNode
  dot?: boolean
  badge?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press-scale relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-full transition-colors ${
        active
          ? isLight
            ? 'bg-[#111113] text-white'
            : 'bg-white text-[#111113]'
          : isLight
            ? 'text-zinc-500 hover:text-zinc-900'
            : 'text-zinc-400 hover:text-white'
      }`}
    >
      <div className="relative">
        {icon}
        {dot && (
          <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#C83E31]" />
        )}
        {badge !== undefined && !dot && (
          <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#C83E31] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
            {badge}
          </span>
        )}
      </div>
      <span className="text-[10px] font-bold tracking-tight">{label}</span>
    </button>
  )
}
