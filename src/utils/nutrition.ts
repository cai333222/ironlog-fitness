import type {
  FoodItem,
  MealLogEntry,
  NutritionGoal,
  NutritionProfile,
  UserSettings,
  WorkoutSession,
} from '../types/fitness'
import type { CycleStatus } from './cycle'

export const DEFAULT_NUTRITION_PROFILE: NutritionProfile = {
  bodyWeightKg: 70,
  heightCm: 175,
  age: 26,
  gender: 'male',
  goal: 'lean_bulk',
  carbCycling: true,
  waterTargetMl: 2500,
}

export const NUTRITION_GOAL_META: Record<
  NutritionGoal,
  { label: string; short: string; desc: string }
> = {
  lean_bulk: {
    label: '干净增肌',
    short: '增肌',
    desc: '训练日适度盈余 + 高碳充糖原，休息日控脂稳蛋白',
  },
  maintain: {
    label: '维持塑形',
    short: '塑形',
    desc: '热量动态平衡，稳步提升力量与肌肉线条',
  },
  cut: {
    label: '保肌减脂',
    short: '减脂',
    desc: '高蛋白防掉肌，优先把碳水留在练前练后窗口',
  },
}

export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  dt.setDate(dt.getDate() + deltaDays)
  return getDateKey(dt)
}

export function formatDateKeyLabel(dateKey: string): string {
  const todayKey = getDateKey()
  if (dateKey === todayKey) return '今天'
  if (dateKey === shiftDateKey(todayKey, -1)) return '昨天'
  const [, m, d] = dateKey.split('-').map(Number)
  return `${m}月${d}日`
}

export interface DailyNutritionTargets {
  calories: number
  protein: number
  carbs: number
  fat: number
  waterMl: number
  isTrainingDay: boolean
  dayModeLabel: string
  bmr: number
  tdee: number
}

/**
 * Computes scientifically calibrated daily calories & macros tailored to body stats,
 * goal, and whether the selected day is a training day or rest day.
 */
export function computeDailyNutritionTargets(
  profile: NutritionProfile,
  settings: UserSettings,
  isTrainingDay: boolean,
): DailyNutritionTargets {
  const w = Math.max(40, Math.min(180, profile.bodyWeightKg || 70))
  const h = Math.max(135, Math.min(220, profile.heightCm || 175))
  const age = Math.max(16, Math.min(80, profile.age || 26))

  // Mifflin-St Jeor BMR
  const bmr = Math.round(10 * w + 6.25 * h - 5 * age + (profile.gender === 'male' ? 5 : -161))

  // Activity factor derived from user's training rhythm
  const trainRatio =
    settings.scheduleMode === 'cycle'
      ? settings.cycleTrainDays / Math.max(1, settings.cycleTrainDays + settings.cycleRestDays)
      : Math.min(1, settings.weeklyGoalDays / 7)
  const activityFactor = 1.32 + trainRatio * 0.34 // ~1.48–1.58 for 3-on-1-off lifters
  const tdee = Math.round(bmr * activityFactor)

  // Calibrate daily calories for goal + carb cycling
  let calDelta = 0
  if (profile.goal === 'lean_bulk') {
    calDelta = profile.carbCycling ? (isTrainingDay ? 300 : 80) : 220
  } else if (profile.goal === 'maintain') {
    calDelta = profile.carbCycling ? (isTrainingDay ? 120 : -120) : 0
  } else {
    // cut
    calDelta = profile.carbCycling ? (isTrainingDay ? -260 : -480) : -380
  }

  const minSafeCal = profile.gender === 'male' ? 1500 : 1250
  const calories = Math.max(minSafeCal, Math.round((tdee + calDelta) / 10) * 10)

  // Protein per kg
  const proteinPerKg =
    profile.goal === 'cut' ? 2.15 : profile.goal === 'lean_bulk' ? 2.0 : 1.85
  const protein = Math.round(w * proteinPerKg)

  // Fat per kg (slightly lower on high-carb training days, slightly higher on rest days)
  const fatPerKg =
    profile.goal === 'cut'
      ? isTrainingDay
        ? 0.65
        : 0.78
      : isTrainingDay
        ? 0.8
        : 0.92
  const fat = Math.max(38, Math.round(w * fatPerKg))

  // Remaining calories go to carbohydrates
  const remainingForCarbs = Math.max(80 * 4, calories - protein * 4 - fat * 9)
  const carbs = Math.round(remainingForCarbs / 4)

  const dayModeLabel = profile.carbCycling
    ? isTrainingDay
      ? '训练日高碳'
      : '休息日控碳'
    : NUTRITION_GOAL_META[profile.goal].label

  return {
    calories,
    protein,
    carbs,
    fat,
    waterMl: profile.waterTargetMl || Math.round(w * 35),
    isTrainingDay,
    dayModeLabel,
    bmr,
    tdee,
  }
}

export interface DailyTotals {
  calories: number
  protein: number
  carbs: number
  fat: number
  entryCount: number
}

export function sumMealLogsForDate(logs: MealLogEntry[], dateKey: string): DailyTotals {
  let calories = 0
  let protein = 0
  let carbs = 0
  let fat = 0
  let entryCount = 0
  for (const l of logs) {
    if (l.dateKey !== dateKey) continue
    calories += l.calories
    protein += l.protein
    carbs += l.carbs
    fat += l.fat
    entryCount += 1
  }
  return {
    calories: Math.round(calories),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
    entryCount,
  }
}

export function isDateATrainingDay(
  dateKey: string,
  sessions: WorkoutSession[],
  hasActiveWorkout: boolean,
  cycleStatus: CycleStatus,
): boolean {
  const todayKey = getDateKey()
  // Did the user actually log a workout on this date?
  const loggedOnDate = sessions.some((s) => !s.isDemo && getDateKey(new Date(s.startedAt)) === dateKey)
  if (loggedOnDate) return true

  if (dateKey === todayKey) {
    if (hasActiveWorkout) return true
    return !cycleStatus.isRestDay
  }

  // For past dates without logged session, treat as rest day
  return false
}

export interface NutritionCoachTip {
  headline: string
  detail: string
  quickFoodIds: string[]
  tone: 'good' | 'action' | 'warn'
}

/**
 * Generates actionable, gym-aware nutrition coaching based on today's remaining macros
 * and training cycle slot (e.g. Chest / Back / Shoulders / Rest).
 */
export function buildNutritionCoachTip(
  totals: DailyTotals,
  targets: DailyNutritionTargets,
  cycleStatus: CycleStatus,
  allFoods: FoodItem[],
  isToday: boolean,
): NutritionCoachTip {
  const calLeft = targets.calories - totals.calories
  const proLeft = targets.protein - totals.protein
  const carbLeft = targets.carbs - totals.carbs
  const foodIdSet = new Set(allFoods.map((f) => f.id))
  const pick = (ids: string[]) => ids.filter((id) => foodIdSet.has(id)).slice(0, 3)

  if (totals.entryCount === 0) {
    if (isToday && targets.isTrainingDay) {
      const slotName = cycleStatus.isRestDay
        ? '力量训练'
        : `${cycleStatus.currentSlot.shortLabel}日`
      return {
        headline: `今天是${slotName}（${targets.dayModeLabel}）`,
        detail: `目标 ${targets.calories} kcal / 蛋白 ${targets.protein}g。练前 1 小时来根香蕉或全麦吐司充糖原，练后补 1 勺蛋白粉 + 瘦肉米饭合成效率最高。`,
        quickFoodIds: pick(['food_egg_whole', 'food_oats', 'food_banana']),
        tone: 'action',
      }
    }
    return {
      headline: isToday ? '今日休息恢复日 · 已自动控碳' : '该日尚未记录饮食',
      detail: `休息日热量下调至 ${targets.calories} kcal，重点稳住 ${targets.protein}g 优质蛋白，帮助前三天训练受损的肌纤维高效超量修复。`,
      quickFoodIds: pick(['food_chicken_breast', 'food_egg_whole', 'food_greek_yogurt']),
      tone: 'action',
    }
  }

  if (calLeft < -180) {
    return {
      headline: `今日热量超出 ${Math.abs(calLeft)} kcal`,
      detail:
        proLeft > 15
          ? `热量已偏高但蛋白还差 ${proLeft}g，后续只吃纯低脂蛋白（蛋清/鸡胸肉/蛋白粉）并多喝水。`
          : '今天吃得偏足，下一餐以清淡绿叶菜和足量饮水为主，明天训练日把糖原用掉即可，无需焦虑。',
      quickFoodIds: pick(['food_egg_white', 'food_broccoli', 'food_cucumber']),
      tone: 'warn',
    }
  }

  if (proLeft >= 30) {
    return {
      headline: `蛋白质还差 ${proLeft}g · 优先补足`,
      detail: `还剩 ${Math.max(0, calLeft)} kcal 预算。增肌/保肌最核心指标是全天蛋白总量，建议直接补鸡胸肉、牛肉、虾仁或 1 勺乳清蛋白。`,
      quickFoodIds: pick(['food_whey_protein', 'food_chicken_breast', 'food_lean_beef']),
      tone: 'action',
    }
  }

  if (targets.isTrainingDay && carbLeft >= 45 && calLeft >= 220) {
    return {
      headline: `训练日碳水还可补 ${carbLeft}g`,
      detail: '蛋白质进度很棒！训练前后补足优质碳水（米饭、红薯、香蕉）能显著提升推拉泵感与恢复速度。',
      quickFoodIds: pick(['food_white_rice', 'food_banana', 'food_sweet_potato']),
      tone: 'action',
    }
  }

  if (Math.abs(calLeft) <= 220 && proLeft <= 15) {
    return {
      headline: '今日三大营养素精准达标',
      detail: `已摄入 ${totals.calories} kcal，蛋白质 ${totals.protein}g / ${targets.protein}g，配比非常干净，保持饮水即可。`,
      quickFoodIds: pick(['food_creatine', 'food_broccoli', 'food_blueberry']),
      tone: 'good',
    }
  }

  return {
    headline: `还可摄入约 ${Math.max(0, calLeft)} kcal`,
    detail: `剩余蛋白 ${Math.max(0, proLeft)}g · 碳水 ${Math.max(0, carbLeft)}g，可灵活搭配正餐或轻食补剂收尾。`,
    quickFoodIds: pick(['food_greek_yogurt', 'food_chicken_sausage', 'food_apple']),
    tone: 'good',
  }
}

export function getLast7DaysNutritionTrend(
  logs: MealLogEntry[],
  targetCalories: number,
): { dateKey: string; label: string; calories: number; protein: number; pct: number }[] {
  const today = getDateKey()
  const out: { dateKey: string; label: string; calories: number; protein: number; pct: number }[] =
    []
  for (let i = 6; i >= 0; i--) {
    const key = shiftDateKey(today, -i)
    const totals = sumMealLogsForDate(logs, key)
    const [, m, d] = key.split('-').map(Number)
    out.push({
      dateKey: key,
      label: i === 0 ? '今' : `${m}/${d}`,
      calories: totals.calories,
      protein: totals.protein,
      pct: Math.min(130, Math.round((totals.calories / Math.max(1, targetCalories)) * 100)),
    })
  }
  return out
}
