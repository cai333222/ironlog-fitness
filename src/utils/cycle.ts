import type {
  Exercise,
  MuscleId,
  PreferredSplit,
  UserSettings,
  WorkoutSession,
} from '../types/fitness'
import { isWorkingSet } from './analytics'

export interface CycleSlot {
  index: number
  shortLabel: string
  title: string
  templateId: string | null // null = rest day
  matchMuscles: MuscleId[]
}

export interface CycleStatus {
  slots: CycleSlot[]
  trainDaysCount: number
  restDaysCount: number
  cycleLength: number
  /** Active slot index (0-based) for today */
  currentSlotIndex: number
  /** Current slot descriptor */
  currentSlot: CycleSlot
  /** Next training slot (useful on rest day or after today's workout is already done) */
  nextTrainSlot: CycleSlot
  /** Whether today is scheduled as a Rest Day */
  isRestDay: boolean
  /** Whether user has already completed a workout today */
  trainedToday: boolean
  /** Number of training days completed in the current active round (0..trainDaysCount) */
  completedTrainDaysInRound: number
  /** Compact summary badge, e.g. "3练1休 · 第1/4天(胸)" */
  badgeText: string
  /** Short cycle pattern label, e.g. "胸 → 背 → 肩 → 休" */
  patternLabel: string
  /** Friendly contextual explanation for today */
  daySummary: string
}

function startOfLocalDay(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function localDaysBetween(fromTs: number, toTs: number): number {
  const msPerDay = 24 * 3600 * 1000
  return Math.round((startOfLocalDay(toTs) - startOfLocalDay(fromTs)) / msPerDay)
}

export function buildCycleSlots(split: PreferredSplit, restDays = 1): CycleSlot[] {
  const clampedRest = Math.max(0, Math.min(2, restDays))
  let trainSlots: Omit<CycleSlot, 'index'>[]

  switch (split) {
    case 'chest_back_shoulders':
      trainSlots = [
        {
          shortLabel: '胸',
          title: '胸日',
          templateId: 'tpl_cbs_chest',
          matchMuscles: ['chest', 'triceps'],
        },
        {
          shortLabel: '背',
          title: '背日',
          templateId: 'tpl_cbs_back',
          matchMuscles: ['back_lats', 'back_upper', 'biceps'],
        },
        {
          shortLabel: '肩',
          title: '肩日',
          templateId: 'tpl_cbs_shoulders',
          matchMuscles: ['shoulders_front', 'shoulders_side', 'shoulders_rear'],
        },
      ]
      break
    case 'ppl':
      trainSlots = [
        {
          shortLabel: '推',
          title: '推日',
          templateId: 'tpl_push',
          matchMuscles: ['chest', 'shoulders_front', 'shoulders_side', 'triceps'],
        },
        {
          shortLabel: '拉',
          title: '拉日',
          templateId: 'tpl_pull',
          matchMuscles: ['back_lats', 'back_upper', 'shoulders_rear', 'biceps'],
        },
        {
          shortLabel: '腿',
          title: '腿臀日',
          templateId: 'tpl_legs',
          matchMuscles: ['quads', 'hamstrings', 'glutes', 'calves'],
        },
      ]
      break
    case 'upper_lower':
      trainSlots = [
        {
          shortLabel: '上',
          title: '上肢日',
          templateId: 'tpl_upper',
          matchMuscles: ['chest', 'back_lats', 'back_upper', 'shoulders_front', 'shoulders_side', 'shoulders_rear', 'biceps', 'triceps'],
        },
        {
          shortLabel: '下',
          title: '下肢日',
          templateId: 'tpl_lower',
          matchMuscles: ['quads', 'hamstrings', 'glutes', 'calves', 'core'],
        },
      ]
      break
    case 'fullbody':
      trainSlots = [
        {
          shortLabel: '全',
          title: '全身日',
          templateId: 'tpl_fullbody',
          matchMuscles: ['chest', 'back_lats', 'quads', 'hamstrings'],
        },
      ]
      break
    case 'free':
    default:
      trainSlots = [
        {
          shortLabel: '练',
          title: '自由训练',
          templateId: null,
          matchMuscles: [],
        },
      ]
      break
  }

  const restSlots: Omit<CycleSlot, 'index'>[] = Array.from({ length: clampedRest }, () => ({
    shortLabel: '休',
    title: '休息日',
    templateId: null,
    matchMuscles: [],
  }))

  return [...trainSlots, ...restSlots].map((s, index) => ({ ...s, index }))
}

/** Detect which training slot (0..trainDaysCount-1) a completed session best represents */
function classifySessionToSlot(
  session: WorkoutSession,
  trainSlots: CycleSlot[],
  exerciseMap: Map<string, Exercise>,
): number {
  const name = session.name

  // 1. Direct name matching first (most accurate when user picked a template)
  for (const slot of trainSlots) {
    if (name.includes(slot.title) || name.startsWith(slot.shortLabel)) {
      return slot.index
    }
  }

  // 2. Dominant primary muscle scoring
  const muscleCounts = new Map<MuscleId, number>()
  for (const entry of session.exercises) {
    const ex = exerciseMap.get(entry.exerciseId)
    if (!ex) continue
    const workingCount = Math.max(1, entry.sets.filter(isWorkingSet).length)
    muscleCounts.set(ex.primaryMuscle, (muscleCounts.get(ex.primaryMuscle) ?? 0) + workingCount)
  }

  let bestIdx = 0
  let bestScore = -1
  for (const slot of trainSlots) {
    let score = 0
    for (const m of slot.matchMuscles) {
      // Give primary signature muscle slightly higher weight
      const weight = m === slot.matchMuscles[0] ? 1.5 : 1
      score += (muscleCounts.get(m) ?? 0) * weight
    }
    if (score > bestScore) {
      bestScore = score
      bestIdx = slot.index
    }
  }

  return bestIdx
}

export function computeCycleStatus(
  sessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
  settings: UserSettings,
  now = Date.now(),
): CycleStatus {
  const restDays = settings.cycleRestDays ?? 1
  const slots = buildCycleSlots(settings.preferredSplit, restDays)
  const trainSlots = slots.filter((s) => s.shortLabel !== '休')
  const trainDaysCount = trainSlots.length
  const restDaysCount = slots.length - trainDaysCount
  const cycleLength = slots.length
  const patternLabel = slots.map((s) => s.shortLabel).join(' → ')
  const rhythmTag = `${trainDaysCount}练${restDaysCount}休`

  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt)
  const latest = sorted[0] ?? null

  if (!latest) {
    const currentSlot = slots[0]
    return {
      slots,
      trainDaysCount,
      restDaysCount,
      cycleLength,
      currentSlotIndex: 0,
      currentSlot,
      nextTrainSlot: trainSlots[0],
      isRestDay: false,
      trainedToday: false,
      completedTrainDaysInRound: 0,
      badgeText: `${rhythmTag} · 第 1/${cycleLength} 天（${currentSlot.shortLabel}）`,
      patternLabel,
      daySummary: `按「${patternLabel}」循环：今天开启第 1 天「${currentSlot.title}」`,
    }
  }

  const daysSince = Math.max(0, localDaysBetween(latest.startedAt, now))
  const lastTrainIdx = classifySessionToSlot(latest, trainSlots, exerciseMap)

  // Already trained today
  if (daysSince === 0) {
    const currentSlot = trainSlots[lastTrainIdx]
    const completedInRound = lastTrainIdx + 1
    const isEndOfTrainBlock = lastTrainIdx === trainDaysCount - 1
    const nextTrainSlot = trainSlots[(lastTrainIdx + 1) % trainDaysCount]

    return {
      slots,
      trainDaysCount,
      restDaysCount,
      cycleLength,
      currentSlotIndex: lastTrainIdx,
      currentSlot,
      nextTrainSlot,
      isRestDay: false,
      trainedToday: true,
      completedTrainDaysInRound: completedInRound,
      badgeText: `${rhythmTag} · 今日已完成「${currentSlot.shortLabel}」✓`,
      patternLabel,
      daySummary:
        isEndOfTrainBlock && restDaysCount > 0
          ? `本轮 ${trainDaysCount} 连练已全部打卡完成，明天安心休息 ${restDaysCount} 天恢复`
          : `今天已完成「${currentSlot.title}」，明天按循环轮到「${nextTrainSlot.title}」`,
    }
  }

  // Last workout was the final training day of the block (e.g., 肩日)
  if (lastTrainIdx === trainDaysCount - 1) {
    if (restDaysCount > 0 && daysSince <= restDaysCount) {
      // Currently inside the scheduled rest day(s)!
      const restSlotIndex = Math.min(cycleLength - 1, trainDaysCount + daysSince - 1)
      const currentSlot = slots[restSlotIndex]
      return {
        slots,
        trainDaysCount,
        restDaysCount,
        cycleLength,
        currentSlotIndex: restSlotIndex,
        currentSlot,
        nextTrainSlot: trainSlots[0],
        isRestDay: true,
        trainedToday: false,
        completedTrainDaysInRound: trainDaysCount,
        badgeText: `${rhythmTag} · 第 ${restSlotIndex + 1}/${cycleLength} 天（休息）`,
        patternLabel,
        daySummary: `刚完成上一轮 ${trainDaysCount} 连练，今天按计划休息恢复；明天重启新一轮「${trainSlots[0].title}」`,
      }
    }

    // Rest day(s) finished -> Start fresh round at Day 1 (e.g. 胸日)!
    const currentSlot = trainSlots[0]
    return {
      slots,
      trainDaysCount,
      restDaysCount,
      cycleLength,
      currentSlotIndex: 0,
      currentSlot,
      nextTrainSlot: currentSlot,
      isRestDay: false,
      trainedToday: false,
      completedTrainDaysInRound: 0,
      badgeText: `${rhythmTag} · 新一轮第 1/${cycleLength} 天（${currentSlot.shortLabel}）`,
      patternLabel,
      daySummary: `已充分休息 ${Math.max(1, daysSince - 1)} 天，今天精力满格开启新一轮「${currentSlot.title}」`,
    }
  }

  // Otherwise advance smoothly to the next training day in the sequence (胸 -> 背 -> 肩)
  const nextIdx = (lastTrainIdx + 1) % trainDaysCount
  const currentSlot = trainSlots[nextIdx]
  return {
    slots,
    trainDaysCount,
    restDaysCount,
    cycleLength,
    currentSlotIndex: nextIdx,
    currentSlot,
    nextTrainSlot: currentSlot,
    isRestDay: false,
    trainedToday: false,
    completedTrainDaysInRound: nextIdx,
    badgeText: `${rhythmTag} · 第 ${nextIdx + 1}/${cycleLength} 天（${currentSlot.shortLabel}）`,
    patternLabel,
    daySummary: `上次练了「${trainSlots[lastTrainIdx].title}」，按「${patternLabel}」循环今天轮到「${currentSlot.title}」`,
  }
}
