import type {
  Exercise,
  MealLogEntry,
  NutritionProfile,
  UserSettings,
  WorkoutSession,
} from '../types/fitness'
import { estimate1RM, isWorkingSet } from './analytics'
import {
  DEFAULT_NUTRITION_PROFILE,
  computeDailyNutritionTargets,
  sumMealLogsForDate,
} from './nutrition'

export type RankTierId =
  | 'iron'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'obsidian'
  | 'legend'

export interface RankTierSpec {
  id: RankTierId
  name: string
  enName: string
  title: string
  minXp: number
  maxXp: number // upper bound before next tier (Infinity for legend)
  primaryColor: string
  secondaryColor: string
  accentColor: string
  tagline: string
}

export const RANK_TIERS: RankTierSpec[] = [
  {
    id: 'iron',
    name: '黑铁',
    enName: 'IRON',
    title: '黑铁新秀',
    minXp: 0,
    maxXp: 600,
    primaryColor: '#52525B',
    secondaryColor: '#9CA3AF',
    accentColor: '#D4D4D8',
    tagline: '推开铁馆大门，建立最初的训练节律',
  },
  {
    id: 'bronze',
    name: '青铜',
    enName: 'BRONZE',
    title: '青铜铁匠',
    minXp: 600,
    maxXp: 1800,
    primaryColor: '#8C5A3C',
    secondaryColor: '#C89268',
    accentColor: '#E8C5A5',
    tagline: '动作逐渐稳定，开始形成规律分化习惯',
  },
  {
    id: 'silver',
    name: '白银',
    enName: 'SILVER',
    title: '白银力士',
    minXp: 1800,
    maxXp: 3800,
    primaryColor: '#64748B',
    secondaryColor: '#CBD5E1',
    accentColor: '#F1F5F9',
    tagline: '渐进超负荷初见成效，力量与线条同步爬坡',
  },
  {
    id: 'gold',
    name: '黄金',
    enName: 'GOLD',
    title: '黄金雕刻',
    minXp: 3800,
    maxXp: 7000,
    primaryColor: '#9A7426',
    secondaryColor: '#D8B45B',
    accentColor: '#F6E7B4',
    tagline: '训练与饮食双线自律，肌肉维度肉眼可见',
  },
  {
    id: 'platinum',
    name: '铂金',
    enName: 'PLATINUM',
    title: '铂金掌控',
    minXp: 7000,
    maxXp: 12000,
    primaryColor: '#3B676B',
    secondaryColor: '#7CB3B8',
    accentColor: '#D6F0F2',
    tagline: '精通容量与恢复周期，各大复合项稳定突破',
  },
  {
    id: 'obsidian',
    name: '曜石',
    enName: 'OBSIDIAN',
    title: '曜石猛兽',
    minXp: 12000,
    maxXp: 20000,
    primaryColor: '#151517',
    secondaryColor: '#3F3F46',
    accentColor: '#E6E482',
    tagline: '铁馆硬核主力，自律早已内化为日常本能',
  },
  {
    id: 'legend',
    name: '传奇',
    enName: 'LEGEND',
    title: '传奇宗师',
    minXp: 20000,
    maxXp: Infinity,
    primaryColor: '#7F1D1D',
    secondaryColor: '#C83E31',
    accentColor: '#E6E482',
    tagline: '长期主义的巅峰，用日复一日的重量雕刻传奇',
  },
]

export const XP_RULES = [
  { label: '完成一次训练', value: '+120 XP', desc: '保底打卡奖励' },
  { label: '每组有效正式组', value: '+15 XP', desc: '按完成正式组累计' },
  { label: '刷新动作 PR', value: '+80 XP', desc: '打破历史最高 1RM' },
  { label: '完成练前热身', value: '+35 XP', desc: '单次做完 ≥3 个热身' },
  { label: '每日饮食记录', value: '+40 XP', desc: '每天记录饮食即可领' },
  { label: '每日蛋白达标', value: '+35 XP', desc: '达到每日目标 ≥85%' },
  { label: '每日饮水达标', value: '+20 XP', desc: '喝满 ≥2000 ml' },
  { label: '单周坚持 ≥2 练', value: '+100 XP', desc: '连续周自律加成' },
]

export interface AchievementBadge {
  id: string
  title: string
  desc: string
  xpHint: string
  unlocked: boolean
  progress: number
  target: number
  unit: string
}

export interface XpBreakdown {
  trainingSessionsXp: number
  workingSetsXp: number
  prBonusXp: number
  warmupBonusXp: number
  nutritionXp: number
  hydrationXp: number
  weeklyStreakXp: number
}

export interface RankStatus {
  totalXp: number
  level: number
  levelFloorXp: number
  nextLevelXp: number
  levelProgressPct: number
  tier: RankTierSpec
  tierIndex: number
  division: 'III' | 'II' | 'I' | '★'
  displayRank: string // e.g. "青铜 III" or "传奇 ★"
  nextDivisionLabel: string | null // e.g. "青铜 II" or "白银 III"
  xpToNextDivision: number
  divisionProgressPct: number
  breakdown: XpBreakdown
  achievements: AchievementBadge[]
  unlockedAchievementsCount: number
  stats: {
    sessionsCount: number
    totalWorkingSets: number
    totalVolumeKg: number
    prCount: number
    nutritionDays: number
    proteinHitDays: number
    waterHitDays: number
    warmupSessions: number
    activeWeeks: number
  }
}

/** Smooth RPG level curve: Lv.1=0, Lv.2=200, Lv.3=450, Lv.4=750 ... gradually scaling */
function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0
  let total = 0
  for (let lv = 1; lv < level; lv++) {
    total += 150 + lv * 50
  }
  return total
}

export function resolveRankFromXp(totalXp: number) {
  const safeXp = Math.max(0, Math.round(totalXp))

  // Compute RPG numeric level
  let level = 1
  while (xpRequiredForLevel(level + 1) <= safeXp && level < 99) {
    level += 1
  }
  const levelFloorXp = xpRequiredForLevel(level)
  const nextLevelXp = xpRequiredForLevel(level + 1)
  const levelProgressPct = Math.min(
    100,
    Math.round(((safeXp - levelFloorXp) / Math.max(1, nextLevelXp - levelFloorXp)) * 100),
  )

  // Resolve Tier & Sub-division (III -> II -> I, or ★ for Legend)
  let tierIndex = 0
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (safeXp >= RANK_TIERS[i].minXp) tierIndex = i
  }
  const tier = RANK_TIERS[tierIndex]

  if (tier.id === 'legend') {
    const starStep = 3000
    const starsExtra = Math.floor((safeXp - tier.minXp) / starStep)
    const stepFloor = tier.minXp + starsExtra * starStep
    const stepNext = stepFloor + starStep
    return {
      level,
      levelFloorXp,
      nextLevelXp,
      levelProgressPct,
      tier,
      tierIndex,
      division: '★' as const,
      displayRank: starsExtra > 0 ? `传奇 ★${starsExtra + 1}` : '传奇 ★',
      nextDivisionLabel: `传奇 ★${starsExtra + 2}`,
      xpToNextDivision: stepNext - safeXp,
      divisionProgressPct: Math.min(100, Math.round(((safeXp - stepFloor) / starStep) * 100)),
    }
  }

  const tierSpan = tier.maxXp - tier.minXp
  const subSpan = tierSpan / 3
  const offsetInTier = safeXp - tier.minXp
  const subIdx = Math.min(2, Math.floor(offsetInTier / subSpan)) // 0=III, 1=II, 2=I
  const divisions: ('III' | 'II' | 'I')[] = ['III', 'II', 'I']
  const division = divisions[subIdx]

  const subFloor = Math.round(tier.minXp + subIdx * subSpan)
  const subNext = Math.round(tier.minXp + (subIdx + 1) * subSpan)
  const nextTier = RANK_TIERS[tierIndex + 1]
  const nextDivisionLabel =
    subIdx < 2 ? `${tier.name} ${divisions[subIdx + 1]}` : `${nextTier.name} III`

  return {
    level,
    levelFloorXp,
    nextLevelXp,
    levelProgressPct,
    tier,
    tierIndex,
    division,
    displayRank: `${tier.name} ${division}`,
    nextDivisionLabel,
    xpToNextDivision: Math.max(0, subNext - safeXp),
    divisionProgressPct: Math.min(
      100,
      Math.round(((safeXp - subFloor) / Math.max(1, subNext - subFloor)) * 100),
    ),
  }
}

function getIsoWeekKey(ts: number): string {
  const d = new Date(ts)
  const day = d.getDay() || 7
  d.setDate(d.getDate() + 4 - day)
  const yearStart = new Date(d.getFullYear(), 0, 1)
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

/**
 * Computes full XP, rank tier, division, weekly bonuses, and 10 milestone achievements
 * from the user's training sessions, PR history, warm-up consistency, meals, and hydration.
 */
export function computeRankStatus(
  sessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
  mealLogs: MealLogEntry[],
  waterLogs: Record<string, number>,
  nutritionProfile: NutritionProfile | undefined,
  settings: UserSettings,
): RankStatus {
  // Walk chronologically to count real historical PR breakthroughs accurately
  const chronological = [...sessions].sort((a, b) => a.startedAt - b.startedAt)
  const best1RM = new Map<string, number>()

  let totalWorkingSets = 0
  let totalVolumeKg = 0
  let prCount = 0
  let warmupSessions = 0
  const weekSessionCounts = new Map<string, number>()
  const recent14dMuscles = new Set<string>()
  const cutoff14d = Date.now() - 14 * 24 * 3600 * 1000

  for (const s of chronological) {
    const wk = getIsoWeekKey(s.startedAt)
    weekSessionCounts.set(wk, (weekSessionCounts.get(wk) ?? 0) + 1)

    if ((s.warmupsCompleted ?? 0) >= 3) {
      warmupSessions += 1
    }

    for (const entry of s.exercises) {
      const ex = exerciseMap.get(entry.exerciseId)
      let sessionBest = 0
      for (const set of entry.sets) {
        if (!isWorkingSet(set)) continue
        totalWorkingSets += 1
        totalVolumeKg += set.weight * set.reps
        const rm = estimate1RM(set.weight, set.reps)
        if (rm > sessionBest) sessionBest = rm
      }
      if (ex && s.startedAt >= cutoff14d && entry.sets.some(isWorkingSet)) {
        recent14dMuscles.add(ex.primaryMuscle)
      }
      if (sessionBest > 0) {
        const prev = best1RM.get(entry.exerciseId) ?? 0
        if (prev > 0 && sessionBest > prev + 0.4) {
          prCount += 1
        }
        if (sessionBest > prev) {
          best1RM.set(entry.exerciseId, sessionBest)
        }
      }
    }
  }

  let activeWeeks = 0
  let maxSessionsInAWeek = 0
  for (const count of weekSessionCounts.values()) {
    if (count >= 2) activeWeeks += 1
    if (count > maxSessionsInAWeek) maxSessionsInAWeek = count
  }

  // Nutrition & hydration XP
  const profile = { ...DEFAULT_NUTRITION_PROFILE, ...(nutritionProfile ?? {}) }
  const refTargets = computeDailyNutritionTargets(profile, settings, true)
  const mealDates = Array.from(new Set(mealLogs.map((l) => l.dateKey)))
  const nutritionDays = mealDates.length
  let proteinHitDays = 0
  for (const dk of mealDates) {
    const totals = sumMealLogsForDate(mealLogs, dk)
    if (totals.protein >= refTargets.protein * 0.85) {
      proteinHitDays += 1
    }
  }

  let waterHitDays = 0
  for (const ml of Object.values(waterLogs)) {
    if (ml >= 2000) waterHitDays += 1
  }

  const breakdown: XpBreakdown = {
    trainingSessionsXp: sessions.length * 120,
    workingSetsXp: totalWorkingSets * 15,
    prBonusXp: prCount * 80,
    warmupBonusXp: warmupSessions * 35,
    nutritionXp: nutritionDays * 40 + proteinHitDays * 35,
    hydrationXp: waterHitDays * 20,
    weeklyStreakXp: activeWeeks * 100,
  }

  const totalXp =
    breakdown.trainingSessionsXp +
    breakdown.workingSetsXp +
    breakdown.prBonusXp +
    breakdown.warmupBonusXp +
    breakdown.nutritionXp +
    breakdown.hydrationXp +
    breakdown.weeklyStreakXp

  const resolved = resolveRankFromXp(totalXp)

  const achievements: AchievementBadge[] = [
    {
      id: 'ach_first_workout',
      title: '初次举铁',
      desc: '完成第 1 次力量训练并保存记录',
      xpHint: '+120 XP',
      unlocked: sessions.length >= 1,
      progress: Math.min(1, sessions.length),
      target: 1,
      unit: '次',
    },
    {
      id: 'ach_100_sets',
      title: '百组筑基',
      desc: '累计完成 100 组有效正式组',
      xpHint: '里程碑',
      unlocked: totalWorkingSets >= 100,
      progress: Math.min(100, totalWorkingSets),
      target: 100,
      unit: '组',
    },
    {
      id: 'ach_500_sets',
      title: '五百铁柱',
      desc: '累计完成 500 组有效正式组',
      xpHint: '硬核进阶',
      unlocked: totalWorkingSets >= 500,
      progress: Math.min(500, totalWorkingSets),
      target: 500,
      unit: '组',
    },
    {
      id: 'ach_10t_volume',
      title: '吨位破万',
      desc: '累计举起总容量突破 10,000 kg',
      xpHint: '力量印记',
      unlocked: totalVolumeKg >= 10000,
      progress: Math.min(10000, Math.round(totalVolumeKg)),
      target: 10000,
      unit: 'kg',
    },
    {
      id: 'ach_first_pr',
      title: '破纪录者',
      desc: '打破任意动作历史 1RM 个人纪录',
      xpHint: '+80 XP/次',
      unlocked: prCount >= 1,
      progress: Math.min(1, prCount),
      target: 1,
      unit: '次',
    },
    {
      id: 'ach_cycle_week',
      title: '三练铁律',
      desc: '单周完成 3 次及以上力量训练',
      xpHint: '+100 XP/周',
      unlocked: maxSessionsInAWeek >= 3,
      progress: Math.min(3, maxSessionsInAWeek),
      target: 3,
      unit: '练',
    },
    {
      id: 'ach_balanced_body',
      title: '全身均衡',
      desc: '近 14 天覆盖 6 个以上不同目标肌群',
      xpHint: '体态均衡',
      unlocked: recent14dMuscles.size >= 6,
      progress: Math.min(6, recent14dMuscles.size),
      target: 6,
      unit: '部位',
    },
    {
      id: 'ach_warmup_pro',
      title: '科学护关节',
      desc: '完成至少 1 次完整练前动态热身并完练',
      xpHint: '+35 XP/次',
      unlocked: warmupSessions >= 1,
      progress: Math.min(1, warmupSessions),
      target: 1,
      unit: '次',
    },
    {
      id: 'ach_protein_hit',
      title: '三分练七分吃',
      desc: '单日蛋白质摄入达到每日目标 ≥85%',
      xpHint: '+35 XP/天',
      unlocked: proteinHitDays >= 1,
      progress: Math.min(1, proteinHitDays),
      target: 1,
      unit: '天',
    },
    {
      id: 'ach_hydration',
      title: '水润满格',
      desc: '单日饮水打卡达到 2,000 ml 以上',
      xpHint: '+20 XP/天',
      unlocked: waterHitDays >= 1,
      progress: Math.min(1, waterHitDays),
      target: 1,
      unit: '天',
    },
  ]

  return {
    totalXp,
    ...resolved,
    breakdown,
    achievements,
    unlockedAchievementsCount: achievements.filter((a) => a.unlocked).length,
    stats: {
      sessionsCount: sessions.length,
      totalWorkingSets,
      totalVolumeKg: Math.round(totalVolumeKg),
      prCount,
      nutritionDays,
      proteinHitDays,
      waterHitDays,
      warmupSessions,
      activeWeeks,
    },
  }
}

export interface SessionXpGain {
  totalGained: number
  baseSessionXp: number
  setsXp: number
  prXp: number
  warmupXp: number
  beforeRank: string
  afterRank: string
  beforeLevel: number
  afterLevel: number
  promotedRank: boolean
  leveledUp: boolean
  afterTier: RankTierSpec
  afterDivisionProgressPct: number
  afterNextDivisionLabel: string | null
  afterXpToNext: number
}

export function computeSessionXpGain(
  session: WorkoutSession,
  prCountInSession: number,
  xpBeforeSession: number,
): SessionXpGain {
  const workingSets = session.exercises.reduce(
    (acc, e) => acc + e.sets.filter(isWorkingSet).length,
    0,
  )
  const baseSessionXp = 120
  const setsXp = workingSets * 15
  const prXp = prCountInSession * 80
  const warmupXp = (session.warmupsCompleted ?? 0) >= 3 ? 35 : 0
  const totalGained = baseSessionXp + setsXp + prXp + warmupXp

  const before = resolveRankFromXp(xpBeforeSession)
  const after = resolveRankFromXp(xpBeforeSession + totalGained)

  return {
    totalGained,
    baseSessionXp,
    setsXp,
    prXp,
    warmupXp,
    beforeRank: before.displayRank,
    afterRank: after.displayRank,
    beforeLevel: before.level,
    afterLevel: after.level,
    promotedRank: before.displayRank !== after.displayRank,
    leveledUp: after.level > before.level,
    afterTier: after.tier,
    afterDivisionProgressPct: after.divisionProgressPct,
    afterNextDivisionLabel: after.nextDivisionLabel,
    afterXpToNext: after.xpToNextDivision,
  }
}
