import type { AppState, Exercise, UserSettings, WorkoutSession } from '../types/fitness'
import { DEFAULT_NUTRITION_PROFILE } from './nutrition'

const STORAGE_KEY = 'ironlog_fitness_pwa_v1'
const ONBOARDING_V4_KEY = 'ironlog_onboarding_v4'
const CYCLE_V5_KEY = 'ironlog_cycle_v5'
const SOMA_V6_KEY = 'ironlog_soma_v6'
const FLEX_V7_KEY = 'ironlog_flex_v7'

export const DEFAULT_SETTINGS: UserSettings = {
  unit: 'kg' as const,
  defaultRestSeconds: 90,
  smartRestTimer: true,
  countSecondaryMuscles: false,
  theme: 'soma',
  scheduleMode: 'flexible',
  cycleTrainDays: 3,
  cycleRestDays: 1,
  weeklyGoalDays: 5,
  progressionMode: 'double',
  targetRepMin: 8,
  targetRepMax: 12,
  preferredSplit: 'free',
  onboardingDone: false,
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(ONBOARDING_V4_KEY, '1')
      localStorage.setItem(CYCLE_V5_KEY, '1')
      localStorage.setItem(SOMA_V6_KEY, '1')
      localStorage.setItem(FLEX_V7_KEY, '1')
      return {
        sessions: [],
        activeWorkout: null,
        customExercises: [],
        customTemplates: [],
        templateOverrides: {},
        nutritionProfile: DEFAULT_NUTRITION_PROFILE,
        mealLogs: [],
        waterLogs: {},
        customFoods: [],
        settings: DEFAULT_SETTINGS,
      }
    }
    const parsed = JSON.parse(raw) as Partial<AppState>
    const sessions = Array.isArray(parsed.sessions) ? parsed.sessions : []
    const hasRealSessions = sessions.some((s) => !s.isDemo)
    const migratedV4 = localStorage.getItem(ONBOARDING_V4_KEY) === '1'
    const migratedV5 = localStorage.getItem(CYCLE_V5_KEY) === '1'
    const migratedV6 = localStorage.getItem(SOMA_V6_KEY) === '1'
    const migratedV7 = localStorage.getItem(FLEX_V7_KEY) === '1'
    const mergedSettings: UserSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    }
    if (!migratedV4) {
      mergedSettings.theme = 'light'
      // If user has not logged any real workouts yet, show the clean 2-step onboarding once
      mergedSettings.onboardingDone = hasRealSessions
      localStorage.setItem(ONBOARDING_V4_KEY, '1')
    }
    if (!migratedV5) {
      mergedSettings.scheduleMode = 'cycle'
      mergedSettings.cycleTrainDays = 3
      mergedSettings.cycleRestDays = 1
      mergedSettings.preferredSplit = 'chest_back_shoulders'
      localStorage.setItem(CYCLE_V5_KEY, '1')
    }
    if (!migratedV6) {
      mergedSettings.theme = 'soma'
      localStorage.setItem(SOMA_V6_KEY, '1')
    }
    if (!migratedV7) {
      // Upgrade default to free-choice daily selection ("今天想练什么自己选")
      mergedSettings.scheduleMode = 'flexible'
      localStorage.setItem(FLEX_V7_KEY, '1')
    }
    return {
      sessions,
      activeWorkout: parsed.activeWorkout ?? null,
      customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
      customTemplates: Array.isArray(parsed.customTemplates) ? parsed.customTemplates : [],
      templateOverrides:
        parsed.templateOverrides && typeof parsed.templateOverrides === 'object'
          ? parsed.templateOverrides
          : {},
      nutritionProfile: {
        ...DEFAULT_NUTRITION_PROFILE,
        ...(parsed.nutritionProfile ?? {}),
      },
      mealLogs: Array.isArray(parsed.mealLogs) ? parsed.mealLogs : [],
      waterLogs:
        parsed.waterLogs && typeof parsed.waterLogs === 'object' ? parsed.waterLogs : {},
      customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : [],
      settings: mergedSettings,
    }
  } catch {
    return {
      sessions: [],
      activeWorkout: null,
      customExercises: [],
      customTemplates: [],
      templateOverrides: {},
      nutritionProfile: DEFAULT_NUTRITION_PROFILE,
      mealLogs: [],
      waterLogs: {},
      customFoods: [],
      settings: DEFAULT_SETTINGS,
    }
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function exportBackupJSON(state: AppState): string {
  return JSON.stringify(
    {
      app: 'IronLog-PWA',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2,
  )
}

export function parseBackupJSON(jsonText: string): AppState | null {
  try {
    const parsed = JSON.parse(jsonText)
    const candidate = parsed?.data ?? parsed
    if (!candidate || !Array.isArray(candidate.sessions)) {
      return null
    }
    return {
      sessions: candidate.sessions,
      activeWorkout: candidate.activeWorkout ?? null,
      customExercises: Array.isArray(candidate.customExercises) ? candidate.customExercises : [],
      customTemplates: Array.isArray(candidate.customTemplates) ? candidate.customTemplates : [],
      templateOverrides:
        candidate.templateOverrides && typeof candidate.templateOverrides === 'object'
          ? candidate.templateOverrides
          : {},
      nutritionProfile: {
        ...DEFAULT_NUTRITION_PROFILE,
        ...(candidate.nutritionProfile ?? {}),
      },
      mealLogs: Array.isArray(candidate.mealLogs) ? candidate.mealLogs : [],
      waterLogs:
        candidate.waterLogs && typeof candidate.waterLogs === 'object' ? candidate.waterLogs : {},
      customFoods: Array.isArray(candidate.customFoods) ? candidate.customFoods : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(candidate.settings ?? {}),
      },
    }
  } catch {
    return null
  }
}

export function exportSessionsCSV(
  sessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
  unit: 'kg' | 'lb',
): string {
  const header = ['日期', '训练名称', '动作', '主练部位', '组序号', '组类型', `重量(${unit})`, '次数', '容量']
  const rows: string[][] = [header]

  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt)
  for (const session of sorted) {
    const dateStr = new Date(session.startedAt).toLocaleDateString('zh-CN')
    for (const exEntry of session.exercises) {
      const ex = exerciseMap.get(exEntry.exerciseId)
      const exName = ex?.name ?? exEntry.exerciseId
      const muscle = ex?.primaryMuscle ?? ''
      exEntry.sets.forEach((set, idx) => {
        if (!set.completed) return
        const vol = Math.round(set.weight * set.reps * 10) / 10
        rows.push([
          dateStr,
          session.name,
          exName,
          muscle,
          String(idx + 1),
          set.type,
          String(set.weight),
          String(set.reps),
          String(vol),
        ])
      })
    }
  }

  return '\uFEFF' + rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n')
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
