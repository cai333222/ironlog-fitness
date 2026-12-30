import type { Exercise, MuscleId, MuscleRegionId, WorkoutSession, WorkoutSet } from '../types/fitness'
import { MUSCLES, MUSCLE_LIST, MUSCLE_REGIONS } from '../data/muscles'

export interface MuscleStats {
  muscleId: MuscleId
  primarySets: number
  secondarySets: number
  effectiveSets: number
  totalVolume: number
  totalReps: number
  exerciseCount: number
  lastTrainedAt: number | null
  recoveryPercent: number
  hoursSinceLast: number | null
  hoursRemaining: number
}

export interface ExerciseHistoryPoint {
  sessionId: string
  date: number
  bestWeight: number
  bestReps: number
  estimated1RM: number
  workingSets: number
  totalVolume: number
  sets: WorkoutSet[]
}

export interface ExerciseSummary {
  exerciseId: string
  exercise: Exercise
  totalWorkingSets: number
  totalReps: number
  totalVolume: number
  sessionCount: number
  best1RM: number
  bestWeight: number
  lastTrainedAt: number | null
  history: ExerciseHistoryPoint[]
}

export interface PeriodOverview {
  sessionCount: number
  totalWorkingSets: number
  totalVolume: number
  totalDurationMinutes: number
  activeMuscleCount: number
  muscleStats: Record<MuscleId, MuscleStats>
  regionSets: { regionId: MuscleRegionId; name: string; color: string; sets: number }[]
  exerciseSummaries: ExerciseSummary[]
  pushSets: number
  pullSets: number
  quadSets: number
  hingeSets: number
}

export function isWorkingSet(set: WorkoutSet): boolean {
  return set.completed && set.type !== 'warmup'
}

/** Epley estimated 1RM formula */
export function estimate1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0
  if (reps === 1) return Math.round(weight * 10) / 10
  return Math.round(weight * (1 + Math.min(reps, 30) / 30) * 10) / 10
}

export function formatWeight(weight: number, unit: 'kg' | 'lb'): string {
  const rounded = Math.round(weight * 10) / 10
  return `${rounded}${unit}`
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatRelativeDate(ts: number, now = Date.now()): string {
  const diffMs = now - ts
  const hours = Math.floor(diffMs / (3600 * 1000))
  if (hours < 1) return '刚刚'
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days === 1) return '昨天'
  if (days < 7) return `${days}天前`
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export function buildExerciseMap(exercises: Exercise[]): Map<string, Exercise> {
  const map = new Map<string, Exercise>()
  for (const ex of exercises) {
    map.set(ex.id, ex)
  }
  return map
}

/** Finds the most recent completed session containing this exercise */
export function getLastExerciseRecord(
  sessions: WorkoutSession[],
  exerciseId: string,
): { date: number; sets: WorkoutSet[] } | null {
  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt)
  for (const session of sorted) {
    const found = session.exercises.find((e) => e.exerciseId === exerciseId)
    if (found) {
      const completed = found.sets.filter((s) => s.completed)
      if (completed.length > 0) {
        return { date: session.startedAt, sets: completed }
      }
    }
  }
  return null
}

/** Computes recovery percentage for every muscle using ALL sessions */
export function computeMuscleRecovery(
  sessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
  now = Date.now(),
): Record<
  MuscleId,
  {
    lastTrainedAt: number | null
    hoursSinceLast: number | null
    hoursRemaining: number
    recoveryPercent: number
  }
> {
  const lastSessionInfo: Partial<Record<MuscleId, { timestamp: number; sets: number }>> = {}

  const sorted = [...sessions].sort((a, b) => b.endedAt - a.endedAt)
  for (const session of sorted) {
    const sessionMuscleSets: Partial<Record<MuscleId, number>> = {}
    for (const exEntry of session.exercises) {
      const ex = exerciseMap.get(exEntry.exerciseId)
      if (!ex) continue
      const workingCount = exEntry.sets.filter(isWorkingSet).length
      if (workingCount === 0) continue
      sessionMuscleSets[ex.primaryMuscle] = (sessionMuscleSets[ex.primaryMuscle] ?? 0) + workingCount
      for (const sec of ex.secondaryMuscles) {
        sessionMuscleSets[sec] = (sessionMuscleSets[sec] ?? 0) + workingCount * 0.5
      }
    }
    for (const [mId, sets] of Object.entries(sessionMuscleSets) as [MuscleId, number][]) {
      if (!lastSessionInfo[mId] && sets >= 1) {
        lastSessionInfo[mId] = { timestamp: session.endedAt, sets }
      }
    }
  }

  const result = {} as Record<
    MuscleId,
    {
      lastTrainedAt: number | null
      hoursSinceLast: number | null
      hoursRemaining: number
      recoveryPercent: number
    }
  >

  for (const m of MUSCLE_LIST) {
    const info = lastSessionInfo[m.id]
    if (!info) {
      result[m.id] = {
        lastTrainedAt: null,
        hoursSinceLast: null,
        hoursRemaining: 0,
        recoveryPercent: 100,
      }
      continue
    }
    const hours = Math.max(0, (now - info.timestamp) / (3600 * 1000))
    // Adjust required recovery slightly by session set load
    const loadMultiplier = Math.min(1.25, Math.max(0.75, 0.75 + info.sets * 0.05))
    const neededHours = m.recoveryHours * loadMultiplier
    const pct = Math.min(100, Math.round((hours / neededHours) * 100))
    result[m.id] = {
      lastTrainedAt: info.timestamp,
      hoursSinceLast: Math.round(hours),
      hoursRemaining: Math.max(0, Math.ceil(neededHours - hours)),
      recoveryPercent: pct,
    }
  }

  return result
}

export function computePeriodOverview(
  allSessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
  periodDays: number, // 0 means all-time
  countSecondary: boolean,
  now = Date.now(),
): PeriodOverview {
  const cutoff = periodDays > 0 ? now - periodDays * 24 * 3600 * 1000 : 0
  const sessions = allSessions
    .filter((s) => s.startedAt >= cutoff)
    .sort((a, b) => a.startedAt - b.startedAt)

  const recoveryMap = computeMuscleRecovery(allSessions, exerciseMap, now)

  const muscleStats = {} as Record<MuscleId, MuscleStats>
  const muscleExerciseSets = new Map<MuscleId, Set<string>>()

  for (const m of MUSCLE_LIST) {
    muscleExerciseSets.set(m.id, new Set())
    muscleStats[m.id] = {
      muscleId: m.id,
      primarySets: 0,
      secondarySets: 0,
      effectiveSets: 0,
      totalVolume: 0,
      totalReps: 0,
      exerciseCount: 0,
      lastTrainedAt: recoveryMap[m.id].lastTrainedAt,
      recoveryPercent: recoveryMap[m.id].recoveryPercent,
      hoursSinceLast: recoveryMap[m.id].hoursSinceLast,
      hoursRemaining: recoveryMap[m.id].hoursRemaining,
    }
  }

  let totalWorkingSets = 0
  let totalVolume = 0
  let totalDurationMinutes = 0
  let pushSets = 0
  let pullSets = 0
  let quadSets = 0
  let hingeSets = 0

  const exerciseHistoryMap = new Map<string, ExerciseHistoryPoint[]>()

  for (const session of sessions) {
    totalDurationMinutes += Math.max(1, Math.round((session.endedAt - session.startedAt) / 60000))

    for (const exEntry of session.exercises) {
      const ex = exerciseMap.get(exEntry.exerciseId)
      if (!ex) continue

      const working = exEntry.sets.filter(isWorkingSet)
      if (working.length === 0) continue

      let exVol = 0
      let exReps = 0
      let best1RM = 0
      let bestWeight = 0
      let bestReps = 0

      for (const s of working) {
        const vol = s.weight * s.reps
        exVol += vol
        exReps += s.reps
        const rm = estimate1RM(s.weight, s.reps)
        if (rm > best1RM) best1RM = rm
        if (s.weight > bestWeight || (s.weight === bestWeight && s.reps > bestReps)) {
          bestWeight = s.weight
          bestReps = s.reps
        }
      }

      totalWorkingSets += working.length
      totalVolume += exVol

      // Movement patterns
      if (ex.movementPattern === 'push') pushSets += working.length
      else if (ex.movementPattern === 'pull') pullSets += working.length
      else if (ex.movementPattern === 'legs_quad') quadSets += working.length
      else if (ex.movementPattern === 'legs_hinge') hingeSets += working.length

      // Primary muscle stats
      const pStat = muscleStats[ex.primaryMuscle]
      pStat.primarySets += working.length
      pStat.totalVolume += exVol
      pStat.totalReps += exReps
      muscleExerciseSets.get(ex.primaryMuscle)?.add(ex.id)

      // Secondary muscles (counted as 0.5 fractional sets)
      for (const secId of ex.secondaryMuscles) {
        const sStat = muscleStats[secId]
        if (sStat) {
          sStat.secondarySets += working.length * 0.5
        }
      }

      const list = exerciseHistoryMap.get(ex.id) ?? []
      list.push({
        sessionId: session.id,
        date: session.startedAt,
        bestWeight,
        bestReps,
        estimated1RM: best1RM,
        workingSets: working.length,
        totalVolume: Math.round(exVol),
        sets: working,
      })
      exerciseHistoryMap.set(ex.id, list)
    }
  }

  let activeMuscleCount = 0
  for (const m of MUSCLE_LIST) {
    const st = muscleStats[m.id]
    st.effectiveSets = Math.round((st.primarySets + (countSecondary ? st.secondarySets : 0)) * 10) / 10
    st.exerciseCount = muscleExerciseSets.get(m.id)?.size ?? 0
    if (st.effectiveSets > 0) activeMuscleCount++
  }

  const regionSets = MUSCLE_REGIONS.map((reg) => {
    const sets = MUSCLE_LIST.filter((m) => m.region === reg.id).reduce(
      (sum, m) => sum + muscleStats[m.id].effectiveSets,
      0,
    )
    return {
      regionId: reg.id,
      name: reg.name,
      color: reg.color,
      sets: Math.round(sets * 10) / 10,
    }
  })

  const exerciseSummaries: ExerciseSummary[] = []
  for (const [exerciseId, history] of exerciseHistoryMap.entries()) {
    const exercise = exerciseMap.get(exerciseId)
    if (!exercise) continue
    const totalSets = history.reduce((acc, h) => acc + h.workingSets, 0)
    const totalVol = history.reduce((acc, h) => acc + h.totalVolume, 0)
    const totalReps = history.reduce((acc, h) => acc + h.sets.reduce((r, s) => r + s.reps, 0), 0)
    const best1RM = Math.max(...history.map((h) => h.estimated1RM))
    const bestWeight = Math.max(...history.map((h) => h.bestWeight))
    const lastTrainedAt = history[history.length - 1]?.date ?? null

    exerciseSummaries.push({
      exerciseId,
      exercise,
      totalWorkingSets: totalSets,
      totalReps,
      totalVolume: Math.round(totalVol),
      sessionCount: history.length,
      best1RM,
      bestWeight,
      lastTrainedAt,
      history,
    })
  }

  exerciseSummaries.sort((a, b) => b.totalWorkingSets - a.totalWorkingSets || b.totalVolume - a.totalVolume)

  return {
    sessionCount: sessions.length,
    totalWorkingSets,
    totalVolume: Math.round(totalVolume),
    totalDurationMinutes,
    activeMuscleCount,
    muscleStats,
    regionSets,
    exerciseSummaries,
    pushSets,
    pullSets,
    quadSets,
    hingeSets,
  }
}

/** Check if any exercise in a newly finished session achieved a new weight or 1RM PR */
export function detectSessionPRs(
  newSession: WorkoutSession,
  previousSessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
): { exerciseName: string; weight: number; reps: number; estimated1RM: number }[] {
  const prevBest1RM = new Map<string, number>()

  for (const session of previousSessions) {
    for (const ex of session.exercises) {
      for (const s of ex.sets) {
        if (!isWorkingSet(s)) continue
        const rm = estimate1RM(s.weight, s.reps)
        if (rm > (prevBest1RM.get(ex.exerciseId) ?? 0)) {
          prevBest1RM.set(ex.exerciseId, rm)
        }
      }
    }
  }

  const prs: { exerciseName: string; weight: number; reps: number; estimated1RM: number }[] = []
  for (const ex of newSession.exercises) {
    const prev = prevBest1RM.get(ex.exerciseId) ?? 0
    if (prev <= 0) continue // only celebrate breaking an existing recorded PR
    let bestSet: WorkoutSet | null = null
    let bestRm = 0
    for (const s of ex.sets) {
      if (!isWorkingSet(s)) continue
      const rm = estimate1RM(s.weight, s.reps)
      if (rm > bestRm) {
        bestRm = rm
        bestSet = s
      }
    }
    if (bestSet && bestRm > prev + 0.4) {
      prs.push({
        exerciseName: exerciseMap.get(ex.exerciseId)?.name ?? ex.exerciseId,
        weight: bestSet.weight,
        reps: bestSet.reps,
        estimated1RM: bestRm,
      })
    }
  }

  return prs
}

export function getMuscleInfo(id: MuscleId) {
  return MUSCLES[id]
}
