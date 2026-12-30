import type { Exercise, MuscleId, WorkoutSession } from '../types/fitness'
import { MUSCLES } from '../data/muscles'
import { computeMuscleRecovery, isWorkingSet } from './analytics'

export type DailyChoiceId =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'legs'
  | 'push'
  | 'pull'
  | 'upper'
  | 'fullbody'

export type DailyChoiceStatus =
  | 'recommended'
  | 'ready'
  | 'recovering'
  | 'fatigued'
  | 'trained_today'

export interface DailyChoiceOption {
  id: DailyChoiceId
  shortLabel: string
  title: string
  subtitle: string
  templateId: string
  primaryMuscles: MuscleId[]
  recoveryPct: number
  lastTrainedDaysAgo: number | null
  lastTrainedLabel: string
  status: DailyChoiceStatus
  badge: string
  advice: string
  score: number
}

export interface RecentDayChip {
  dateKey: string
  label: string // e.g. "12/28" or "昨天" or "今天"
  summary: string // e.g. "胸" or "休" or "待选"
  isRest: boolean
  isToday: boolean
  sessionCount: number
}

export interface DailyChooserSummary {
  options: DailyChoiceOption[]
  recommendedOption: DailyChoiceOption
  recentDays: RecentDayChip[]
  consecutiveTrainDays: number
  trainedToday: boolean
  todayTrainedLabel: string | null
  shouldSuggestRest: boolean
  restReason: string | null
}

const CHOICE_SPECS: {
  id: DailyChoiceId
  shortLabel: string
  title: string
  subtitle: string
  templateId: string
  primaryMuscles: MuscleId[]
}[] = [
  {
    id: 'chest',
    shortLabel: '胸',
    title: '胸大肌 + 三头',
    subtitle: '多角度雕琢胸肌线条，后半段高效收尾肱三头肌',
    templateId: 'tpl_cbs_chest',
    primaryMuscles: ['chest', 'triceps'],
  },
  {
    id: 'back',
    shortLabel: '背',
    title: '背阔上背 + 二头',
    subtitle: '垂直下拉加宽 + 水平划船增厚，顺带收尾二头',
    templateId: 'tpl_cbs_back',
    primaryMuscles: ['back_lats', 'back_upper', 'biceps'],
  },
  {
    id: 'shoulders',
    shortLabel: '肩',
    title: '前中后束立体强化',
    subtitle: '推举 + 侧平举 + 后束飞鸟面拉，打造立体肩宽',
    templateId: 'tpl_cbs_shoulders',
    primaryMuscles: ['shoulders_front', 'shoulders_side', 'shoulders_rear'],
  },
  {
    id: 'legs',
    shortLabel: '腿',
    title: '腿臀综合强化',
    subtitle: '深蹲、RDL 与孤立腿屈伸弯举，均衡覆盖下肢',
    templateId: 'tpl_legs',
    primaryMuscles: ['quads', 'hamstrings', 'glutes', 'calves'],
  },
  {
    id: 'push',
    shortLabel: '推',
    title: '推日（胸肩三头）',
    subtitle: '一次覆盖上肢全部推类肌群，适合时间紧凑的日子',
    templateId: 'tpl_push',
    primaryMuscles: ['chest', 'shoulders_front', 'triceps'],
  },
  {
    id: 'pull',
    shortLabel: '拉',
    title: '拉日（背阔后束二头）',
    subtitle: '强化背部与体态后链，平衡平时推胸压力',
    templateId: 'tpl_pull',
    primaryMuscles: ['back_lats', 'back_upper', 'shoulders_rear', 'biceps'],
  },
  {
    id: 'upper',
    shortLabel: '上肢',
    title: '上肢推拉综合',
    subtitle: '推拉结合高效平衡，一练覆盖胸背肩臂',
    templateId: 'tpl_upper',
    primaryMuscles: ['chest', 'back_lats', 'shoulders_side'],
  },
  {
    id: 'fullbody',
    shortLabel: '全身',
    title: '全身高效激活',
    subtitle: '大复合动作串起上下肢，适合间隔多日后回归',
    templateId: 'tpl_fullbody',
    primaryMuscles: ['quads', 'chest', 'back_lats', 'shoulders_side'],
  },
]

function startOfLocalDay(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function formatDateKey(ts: number): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function summarizeSessionShort(
  session: WorkoutSession,
  exerciseMap: Map<string, Exercise>,
): string {
  const regionHits = new Map<string, number>()
  for (const e of session.exercises) {
    const ex = exerciseMap.get(e.exerciseId)
    if (!ex) continue
    const wSets = e.sets.filter(isWorkingSet).length
    if (wSets === 0) continue
    const region = MUSCLES[ex.primaryMuscle].region
    regionHits.set(region, (regionHits.get(region) ?? 0) + wSets)
  }
  const regionLabel: Record<string, string> = {
    chest: '胸',
    back: '背',
    shoulders: '肩',
    legs: '腿',
    arms: '臂',
    core: '核心',
  }
  const sorted = Array.from(regionHits.entries()).sort((a, b) => b[1] - a[1])
  if (sorted.length === 0) return '练'
  if (sorted.length >= 3 && sorted[0][1] < 10) return '全身'
  return regionLabel[sorted[0][0]] ?? '练'
}

export function computeDailyChoiceOptions(
  sessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
  now = Date.now(),
): DailyChooserSummary {
  const recovery = computeMuscleRecovery(sessions, exerciseMap, now)
  const todayStart = startOfLocalDay(now)
  const dayMs = 24 * 3600 * 1000

  // Map sessions by local day key
  const sessionsByDay = new Map<string, WorkoutSession[]>()
  for (const s of sessions) {
    const dk = formatDateKey(s.startedAt)
    const list = sessionsByDay.get(dk) ?? []
    list.push(s)
    sessionsByDay.set(dk, list)
  }

  // Last 5 days strip (oldest -> today)
  const recentDays: RecentDayChip[] = []
  for (let offset = 4; offset >= 0; offset--) {
    const ts = todayStart - offset * dayMs
    const dk = formatDateKey(ts)
    const d = new Date(ts)
    const daySessions = sessionsByDay.get(dk) ?? []
    const isToday = offset === 0
    const label = isToday ? '今天' : offset === 1 ? '昨天' : `${d.getMonth() + 1}/${d.getDate()}`
    const summary =
      daySessions.length > 0
        ? Array.from(new Set(daySessions.map((s) => summarizeSessionShort(s, exerciseMap))))
            .slice(0, 2)
            .join('/')
        : isToday
          ? '待选'
          : '休'
    recentDays.push({
      dateKey: dk,
      label,
      summary,
      isRest: daySessions.length === 0,
      isToday,
      sessionCount: daySessions.length,
    })
  }

  // Compute consecutive training days ending today (or yesterday if today not trained yet)
  const todayKey = formatDateKey(todayStart)
  const todaySessions = sessionsByDay.get(todayKey) ?? []
  const trainedToday = todaySessions.length > 0
  const todayTrainedLabel = trainedToday
    ? Array.from(new Set(todaySessions.map((s) => summarizeSessionShort(s, exerciseMap)))).join(' + ')
    : null

  let consecutiveTrainDays = 0
  let checkOffset = trainedToday ? 0 : 1
  while (checkOffset < 14) {
    const dk = formatDateKey(todayStart - checkOffset * dayMs)
    if ((sessionsByDay.get(dk) ?? []).length > 0) {
      consecutiveTrainDays += 1
      checkOffset += 1
    } else {
      break
    }
  }

  // Evaluate each body-part choice dynamically against real recovery & recency
  const options: DailyChoiceOption[] = CHOICE_SPECS.map((spec) => {
    const pcts = spec.primaryMuscles.map((m) => recovery[m]?.recoveryPercent ?? 100)
    const minRecovery = Math.min(...pcts)
    const avgRecovery = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length)

    // Most recent timestamp any primary muscle of this choice was trained
    const lastHoursList = spec.primaryMuscles
      .map((m) => recovery[m]?.hoursSinceLast)
      .filter((h): h is number => h !== null)
    const hoursSinceLast = lastHoursList.length > 0 ? Math.min(...lastHoursList) : null
    const daysSinceLast = hoursSinceLast !== null ? Math.floor(hoursSinceLast / 24) : null

    const lastTrainedLabel =
      hoursSinceLast === null
        ? '暂未记录'
        : hoursSinceLast < 18
          ? '今天已练'
          : daysSinceLast === 0 || daysSinceLast === 1
            ? '昨天练过'
            : `${daysSinceLast}天前`

    // Smart score: reward fully recovered muscles that haven't been hit in a while
    const recencyBonus =
      daysSinceLast === null ? 3.5 : Math.min(5, daysSinceLast * 0.9)
    const readinessScore = minRecovery >= 90 ? 4 : minRecovery >= 75 ? 2 : minRecovery >= 60 ? -1 : -5
    const singleFocusBonus = ['chest', 'back', 'shoulders', 'legs'].includes(spec.id) ? 0.5 : 0
    const score = readinessScore + recencyBonus + singleFocusBonus

    let status: DailyChoiceStatus = 'ready'
    let badge = `满血 ${avgRecovery}%`
    let advice = ''

    if (hoursSinceLast !== null && hoursSinceLast < 16) {
      status = 'trained_today'
      badge = '今日已练'
      advice = `你今天已经练过${spec.shortLabel}部了，建议让肌纤维充分修复，想继续练可以选其他未疲劳部位。`
    } else if (minRecovery < 60) {
      status = 'fatigued'
      badge = `恢复 ${minRecovery}%`
      advice = `主肌群「${MUSCLES[spec.primaryMuscles[0]].shortName}」刚刺激过（${lastTrainedLabel}，恢复仅 ${minRecovery}%），今天就先别硬冲了，换个满血部位更高效。`
    } else if (minRecovery < 82) {
      status = 'recovering'
      badge = `恢复 ${avgRecovery}%`
      advice = `距上次约 ${lastTrainedLabel}，仍在修复尾声；如果今天状态不错可以适当控量练，追求大重量建议优先满血部位。`
    } else {
      status = 'ready'
      badge = daysSinceLast === null ? '满血可练' : `${daysSinceLast}天未练`
      advice =
        daysSinceLast === null
          ? `「${spec.shortLabel}」目前满血就绪，可以作为今天自由开练的首选。`
          : `已满血恢复（${avgRecovery}%），距上次 ${daysSinceLast} 天，今天练「${spec.shortLabel}」刺激效率很高。`
    }

    return {
      ...spec,
      recoveryPct: avgRecovery,
      lastTrainedDaysAgo: daysSinceLast,
      lastTrainedLabel,
      status,
      badge,
      advice,
      score,
    }
  })

  // Mark the highest-scoring ready choice as "recommended"
  const readyCandidates = options
    .filter((o) => o.status === 'ready')
    .sort((a, b) => b.score - a.score)

  const best = readyCandidates[0] ?? [...options].sort((a, b) => b.score - a.score)[0]
  const finalOptions = options.map((o) =>
    o.id === best.id && o.status === 'ready'
      ? {
          ...o,
          status: 'recommended' as const,
          badge: '推荐',
          advice:
            sessions.length === 0
              ? `还没记录历史训练，建议先从「${o.shortLabel}（${o.title}）」开场，练完系统就会记住你的节奏。`
              : o.lastTrainedDaysAgo === null
                ? `近几天还没练到「${o.shortLabel}」，目前 100% 满血，今天最推荐补上这一块！`
                : `根据你近几天的实际训练记录，「${o.shortLabel}」已满血且距上次 ${o.lastTrainedDaysAgo} 天，今天练它收益最高。`,
        }
      : o,
  )

  const recommendedOption =
    finalOptions.find((o) => o.id === best.id) ?? finalOptions[0]

  const majorIds: MuscleId[] = ['chest', 'back_lats', 'shoulders_side', 'quads', 'hamstrings']
  const avgMajorRecovery = Math.round(
    majorIds.reduce((sum, m) => sum + (recovery[m]?.recoveryPercent ?? 100), 0) / majorIds.length,
  )

  let shouldSuggestRest = false
  let restReason: string | null = null
  if (consecutiveTrainDays >= 3 && !trainedToday) {
    shouldSuggestRest = true
    restReason = `你已经连续训练 ${consecutiveTrainDays} 天了，肌肉是在休息时生长的，今天很适合安排 1 天休整恢复（或仅做轻度热身拉伸）。`
  } else if (avgMajorRecovery < 68 && !trainedToday) {
    shouldSuggestRest = true
    restReason = `主要大肌群平均恢复度仅 ${avgMajorRecovery}%，如果今天感觉疲劳，建议休息一天再战。`
  }

  return {
    options: finalOptions,
    recommendedOption,
    recentDays,
    consecutiveTrainDays,
    trainedToday,
    todayTrainedLabel,
    shouldSuggestRest,
    restReason,
  }
}
