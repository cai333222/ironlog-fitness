import type { Exercise, UserSettings, WorkoutSession, WorkoutSet } from '../types/fitness'
import { getLastExerciseRecord, isWorkingSet } from './analytics'

export type ProgressionAction = 'increase_weight' | 'increase_reps' | 'hold' | 'baseline'

export interface ProgressionSuggestion {
  exerciseId: string
  action: ProgressionAction
  targetWeight: number
  targetReps: number
  deltaWeight: number
  deltaReps: number
  badge: string
  reason: string
  lastSets: WorkoutSet[]
  /** Per-set prefill values aligned with last session's set count */
  prefillSets: { weight: number; reps: number }[]
}

/** Standard increment by equipment and unit */
export function getWeightIncrement(exercise: Exercise, unit: 'kg' | 'lb'): number {
  if (exercise.equipment === 'bodyweight') return 0
  if (unit === 'lb') {
    return exercise.equipment === 'barbell' || exercise.equipment === 'machine' ? 5 : 5
  }
  if (exercise.equipment === 'barbell' || exercise.equipment === 'machine') return 2.5
  return 2 // dumbbell / cable
}

function roundWeight(val: number): number {
  return Math.round(val * 2) / 2
}

/**
 * openGym-inspired automatic progression engine:
 * - Double Progression (`double`): stay at current weight until all working sets hit `targetRepMax`,
 *   then increase weight by equipment increment and drop target reps back to `targetRepMin`.
 *   Otherwise nudge reps +1 above last session's lowest working set toward `targetRepMax`.
 * - Linear Progression (`linear`): if all working sets reached at least `targetRepMin`,
 *   increase weight by equipment increment while keeping reps at `targetRepMin`.
 * - Off (`off`): simply repeat last session's weights and reps.
 */
export function computeProgressionTarget(
  exercise: Exercise,
  sessions: WorkoutSession[],
  settings: UserSettings,
  defaultSetCount = 3,
): ProgressionSuggestion | null {
  const last = getLastExerciseRecord(sessions, exercise.id)
  if (!last) return null

  const workingSets = last.sets.filter(isWorkingSet)
  if (workingSets.length === 0) return null

  const { progressionMode, targetRepMin, targetRepMax, unit } = settings
  const repMin = Math.max(1, targetRepMin || 8)
  const repMax = Math.max(repMin + 1, targetRepMax || 12)
  const setCount = Math.min(5, Math.max(defaultSetCount, workingSets.length))

  // Representative top/working weight from last session
  const topWeight = Math.max(...workingSets.map((s) => s.weight))
  const minReps = Math.min(...workingSets.map((s) => s.reps))
  const maxReps = Math.max(...workingSets.map((s) => s.reps))
  const avgReps = Math.round(workingSets.reduce((sum, s) => sum + s.reps, 0) / workingSets.length)
  const inc = getWeightIncrement(exercise, unit)

  if (progressionMode === 'off') {
    return {
      exerciseId: exercise.id,
      action: 'hold',
      targetWeight: topWeight,
      targetReps: avgReps,
      deltaWeight: 0,
      deltaReps: 0,
      badge: '沿用上次',
      reason: `按上次记录预填：${topWeight}${unit} × ${avgReps} 次`,
      lastSets: workingSets,
      prefillSets: Array.from({ length: setCount }, (_, i) => ({
        weight: workingSets[i]?.weight ?? topWeight,
        reps: workingSets[i]?.reps ?? avgReps,
      })),
    }
  }

  // Bodyweight exercises progress strictly via reps
  if (exercise.equipment === 'bodyweight' || topWeight === 0) {
    const nextReps = minReps + 1
    return {
      exerciseId: exercise.id,
      action: 'increase_reps',
      targetWeight: topWeight,
      targetReps: nextReps,
      deltaWeight: 0,
      deltaReps: 1,
      badge: `目标 +1 次`,
      reason: `上次最低 ${minReps} 次，今日尝试每组做到 ${nextReps} 次`,
      lastSets: workingSets,
      prefillSets: Array.from({ length: setCount }, (_, i) => ({
        weight: workingSets[i]?.weight ?? topWeight,
        reps: Math.max(nextReps, (workingSets[i]?.reps ?? minReps) + (i === workingSets.length - 1 ? 1 : 0)),
      })),
    }
  }

  if (progressionMode === 'linear') {
    const metLinearTarget = workingSets.every((s) => s.reps >= repMin)
    if (metLinearTarget) {
      const nextWeight = roundWeight(topWeight + inc)
      return {
        exerciseId: exercise.id,
        action: 'increase_weight',
        targetWeight: nextWeight,
        targetReps: repMin,
        deltaWeight: inc,
        deltaReps: 0,
        badge: `线性加重 +${inc}${unit}`,
        reason: `上次 ${workingSets.length} 组全部达标 ${repMin} 次 → 今日自动升级至 ${nextWeight}${unit} × ${repMin} 次`,
        lastSets: workingSets,
        prefillSets: Array.from({ length: setCount }, () => ({
          weight: nextWeight,
          reps: repMin,
        })),
      }
    }
    return {
      exerciseId: exercise.id,
      action: 'increase_reps',
      targetWeight: topWeight,
      targetReps: repMin,
      deltaWeight: 0,
      deltaReps: Math.max(1, repMin - minReps),
      badge: `稳固 ${topWeight}${unit}`,
      reason: `上次有组未满 ${repMin} 次（最低 ${minReps} 次），今日维持 ${topWeight}${unit} 补齐至全组 ${repMin} 次`,
      lastSets: workingSets,
      prefillSets: Array.from({ length: setCount }, () => ({
        weight: topWeight,
        reps: repMin,
      })),
    }
  }

  // Default: Double Progression (`double`)
  const allHitMax = workingSets.length >= 2 && workingSets.every((s) => s.reps >= repMax)
  if (allHitMax) {
    const nextWeight = roundWeight(topWeight + inc)
    return {
      exerciseId: exercise.id,
      action: 'increase_weight',
      targetWeight: nextWeight,
      targetReps: repMin,
      deltaWeight: inc,
      deltaReps: repMin - repMax,
      badge: `双渐进加重 +${inc}${unit}`,
      reason: `上次 ${workingSets.length} 组全部打满 ${repMax} 次 → 今日自动加重至 ${nextWeight}${unit}，次数回落至 ${repMin} 次起步`,
      lastSets: workingSets,
      prefillSets: Array.from({ length: setCount }, () => ({
        weight: nextWeight,
        reps: repMin,
      })),
    }
  }

  // Still inside the rep range [repMin, repMax): aim +1 rep on weaker sets
  const nextReps = Math.min(repMax, Math.max(repMin, minReps + 1))
  const bumpedPrefill = Array.from({ length: setCount }, (_, i) => {
    const prev = workingSets[i]
    if (!prev) return { weight: topWeight, reps: nextReps }
    const targetForSet = prev.reps < repMax ? Math.min(repMax, prev.reps + 1) : repMax
    return { weight: prev.weight, reps: targetForSet }
  })

  return {
    exerciseId: exercise.id,
    action: 'increase_reps',
    targetWeight: topWeight,
    targetReps: nextReps,
    deltaWeight: 0,
    deltaReps: Math.max(1, nextReps - minReps),
    badge: `双渐进冲 ${nextReps} 次`,
    reason: `上次 ${topWeight}${unit}（${minReps === maxReps ? `${minReps}次` : `${minReps}-${maxReps}次`}）→ 今日维持重量冲每组 ${nextReps} 次（全达 ${repMax} 次即加重）`,
    lastSets: workingSets,
    prefillSets: bumpedPrefill,
  }
}
