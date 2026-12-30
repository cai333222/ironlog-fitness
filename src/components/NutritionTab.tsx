import React, { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Plus,
  Minus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  Check,
  Utensils,
} from 'lucide-react'
import type {
  FoodCategory,
  FoodItem,
  MealLogEntry,
  MealSlot,
  NutritionGoal,
  NutritionProfile,
  UserSettings,
  WorkoutSession,
} from '../types/fitness'
import { BUILTIN_FOODS, FOOD_CATEGORIES, MEAL_SLOTS } from '../data/foods'
import type { CycleStatus } from '../utils/cycle'
import {
  DEFAULT_NUTRITION_PROFILE,
  NUTRITION_GOAL_META,
  buildNutritionCoachTip,
  computeDailyNutritionTargets,
  formatDateKeyLabel,
  getDateKey,
  getLast7DaysNutritionTrend,
  isDateATrainingDay,
  shiftDateKey,
  sumMealLogsForDate,
} from '../utils/nutrition'

interface NutritionTabProps {
  profile: NutritionProfile
  mealLogs: MealLogEntry[]
  waterLogs: Record<string, number>
  customFoods: FoodItem[]
  sessions: WorkoutSession[]
  hasActiveWorkout: boolean
  cycleStatus: CycleStatus
  settings: UserSettings
  onUpdateProfile: (patch: Partial<NutritionProfile>) => void
  onAddMealLog: (entry: Omit<MealLogEntry, 'id' | 'createdAt'>) => void
  onDeleteMealLog: (id: string) => void
  onUpdateWater: (dateKey: string, deltaMl: number) => void
  onAddCustomFood: (food: FoodItem) => void
  onOpenSettings: () => void
}

const PORTION_STEPS = [0.5, 1, 1.5, 2, 3]

export const NutritionTab: React.FC<NutritionTabProps> = ({
  profile,
  mealLogs,
  waterLogs,
  customFoods,
  sessions,
  hasActiveWorkout,
  cycleStatus,
  settings,
  onUpdateProfile,
  onAddMealLog,
  onDeleteMealLog,
  onUpdateWater,
  onAddCustomFood,
  onOpenSettings,
}) => {
  const isLight = settings.theme !== 'dark'
  const isSoma = settings.theme === 'soma'
  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'

  const todayKey = getDateKey()
  const [selectedDate, setSelectedDate] = useState<string>(todayKey)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerMeal, setPickerMeal] = useState<MealSlot>('lunch')
  const [pickerTab, setPickerTab] = useState<'library' | 'custom'>('library')
  const [pickerQuery, setPickerQuery] = useState('')
  const [pickerCategory, setPickerCategory] = useState<FoodCategory | 'all'>('all')
  const [selectedFoodId, setSelectedFoodId] = useState<string | null>(null)
  const [servings, setServings] = useState<number>(1)

  const [profileOpen, setProfileOpen] = useState(false)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  // Custom food form state
  const [customName, setCustomName] = useState('')
  const [customServing, setCustomServing] = useState('1 份')
  const [customCal, setCustomCal] = useState('300')
  const [customPro, setCustomPro] = useState('25')
  const [customCarb, setCustomCarb] = useState('30')
  const [customFat, setCustomFat] = useState('8')
  const [saveCustomToLib, setSaveCustomToLib] = useState(true)

  const allFoods = useMemo(() => [...customFoods, ...BUILTIN_FOODS], [customFoods])
  const foodMap = useMemo(() => new Map(allFoods.map((f) => [f.id, f])), [allFoods])

  const isTrainingDay = useMemo(
    () => isDateATrainingDay(selectedDate, sessions, hasActiveWorkout, cycleStatus),
    [selectedDate, sessions, hasActiveWorkout, cycleStatus],
  )

  const targets = useMemo(
    () => computeDailyNutritionTargets(profile, settings, isTrainingDay),
    [profile, settings, isTrainingDay],
  )

  const totals = useMemo(
    () => sumMealLogsForDate(mealLogs, selectedDate),
    [mealLogs, selectedDate],
  )

  const dayLogs = useMemo(
    () => mealLogs.filter((l) => l.dateKey === selectedDate),
    [mealLogs, selectedDate],
  )

  const waterMl = waterLogs[selectedDate] ?? 0
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, targets.waterMl)) * 100))

  const coachTip = useMemo(
    () =>
      buildNutritionCoachTip(
        totals,
        targets,
        cycleStatus,
        allFoods,
        selectedDate === todayKey,
      ),
    [totals, targets, cycleStatus, allFoods, selectedDate, todayKey],
  )

  const weeklyTrend = useMemo(
    () => getLast7DaysNutritionTrend(mealLogs, targets.calories),
    [mealLogs, targets.calories],
  )

  const filteredFoods = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    return allFoods.filter((f) => {
      if (pickerCategory !== 'all' && f.category !== pickerCategory) return false
      if (!q) return true
      return f.name.toLowerCase().includes(q)
    })
  }, [allFoods, pickerCategory, pickerQuery])

  const calPct = Math.min(100, Math.round((totals.calories / Math.max(1, targets.calories)) * 100))
  const calRemaining = targets.calories - totals.calories
  const isOverCal = calRemaining < 0

  const showToast = (msg: string) => {
    setToastMsg(msg)
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2200)
  }

  const openPickerForMeal = (meal: MealSlot) => {
    setPickerMeal(meal)
    setPickerTab('library')
    setSelectedFoodId(null)
    setServings(1)
    setPickerQuery('')
    setPickerOpen(true)
  }

  const handleLogFood = (food: FoodItem, mult: number, meal: MealSlot) => {
    const safeMult = Math.max(0.25, Math.min(10, mult))
    onAddMealLog({
      dateKey: selectedDate,
      mealType: meal,
      foodId: food.id,
      name: food.name,
      servingLabel: food.servingLabel,
      servings: safeMult,
      calories: Math.round(food.calories * safeMult),
      protein: Math.round(food.protein * safeMult * 10) / 10,
      carbs: Math.round(food.carbs * safeMult * 10) / 10,
      fat: Math.round(food.fat * safeMult * 10) / 10,
    })
    const mealName = MEAL_SLOTS.find((m) => m.id === meal)?.name ?? '今日饮食'
    showToast(`已记录「${food.name}」到${mealName}`)
  }

  const handleQuickLogCoachFood = (food: FoodItem) => {
    const defaultSlot: MealSlot =
      food.category === 'peri_workout'
        ? food.id === 'food_banana' || food.id === 'food_americano'
          ? 'pre_workout'
          : 'post_workout'
        : totals.entryCount === 0
          ? 'breakfast'
          : 'snack'
    handleLogFood(food, 1, defaultSlot)
  }

  const handleSaveCustomMeal = (e: React.FormEvent) => {
    e.preventDefault()
    const name = customName.trim()
    if (!name) return
    const calories = Math.max(0, Math.round(Number(customCal) || 0))
    const protein = Math.max(0, Math.round((Number(customPro) || 0) * 10) / 10)
    const carbs = Math.max(0, Math.round((Number(customCarb) || 0) * 10) / 10)
    const fat = Math.max(0, Math.round((Number(customFat) || 0) * 10) / 10)
    const foodId = `custom_food_${Date.now()}`
    const newFood: FoodItem = {
      id: foodId,
      name,
      category: 'dining_out',
      servingLabel: customServing.trim() || '1 份',
      calories,
      protein,
      carbs,
      fat,
      isCustom: true,
    }
    if (saveCustomToLib) {
      onAddCustomFood(newFood)
    }
    handleLogFood(newFood, 1, pickerMeal)
    setCustomName('')
    setPickerOpen(false)
  }

  const ringRadius = 34
  const ringCirc = 2 * Math.PI * ringRadius
  const ringOffset = ringCirc * (1 - calPct / 100)

  const goalMeta = NUTRITION_GOAL_META[profile.goal]

  const macros = [
    {
      label: '蛋白质',
      val: totals.protein,
      target: targets.protein,
      barColor: '#E6E482',
      hint: '增肌核心',
    },
    {
      label: '碳水化合物',
      val: totals.carbs,
      target: targets.carbs,
      barColor: 'rgba(255,255,255,0.88)',
      hint: targets.isTrainingDay ? '供能充糖' : '适度控碳',
    },
    {
      label: '脂肪',
      val: totals.fat,
      target: targets.fat,
      barColor: '#E5A854',
      hint: '激素平衡',
    },
  ]

  // Live preview inside Body Profile Modal
  const previewTrainTargets = computeDailyNutritionTargets(profile, settings, true)
  const previewRestTargets = computeDailyNutritionTargets(profile, settings, false)

  return (
    <div className="px-4 pb-32 safe-top space-y-4">
      {/* Header */}
      <div className="pt-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
            NUTRITION · {goalMeta.label}
          </p>
          <h1 className="text-[26px] font-black tracking-tight leading-none">每日饮食</h1>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="press-scale glass-surface rounded-full px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 tabular-nums"
          >
            <SlidersHorizontal className="w-3 h-3" />
            {profile.bodyWeightKg}kg · {goalMeta.short}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="press-scale w-9 h-9 rounded-full glass-surface flex items-center justify-center"
            aria-label="设置与主题"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Date Switcher Strip */}
      <div className="flex items-center justify-between glass-surface rounded-full px-2 py-1.5">
        <button
          type="button"
          onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
          className="press-scale w-8 h-8 rounded-full chip-neutral flex items-center justify-center"
          aria-label="查看前一天"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
          <span>{formatDateKeyLabel(selectedDate)}</span>
          <span className={`text-[10px] font-semibold ${mutedText}`}>{selectedDate}</span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              targets.isTrainingDay
                ? isLight
                  ? 'bg-[#111113] text-[#E6E482]'
                  : 'bg-[#E6E482] text-[#111113]'
                : 'chip-neutral'
            }`}
          >
            {targets.dayModeLabel}
          </span>
        </div>
        <button
          type="button"
          disabled={selectedDate >= todayKey}
          onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
          className={`press-scale w-8 h-8 rounded-full chip-neutral flex items-center justify-center ${
            selectedDate >= todayKey ? 'opacity-30 cursor-not-allowed' : ''
          }`}
          aria-label="查看后一天"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Toast Feedback */}
      {toastMsg && (
        <div className="rounded-full px-4 py-2 bg-[#111113] text-white text-xs font-semibold flex items-center justify-center gap-1.5 animate-soft-pop shadow-lg">
          <Check className="w-3.5 h-3.5 text-[#E6E482]" />
          {toastMsg}
        </div>
      )}

      {/* Hero SOMA Smoked-Glass Calorie & Macro Dashboard */}
      <div
        className={`rounded-[30px] p-5 text-white space-y-4 ${
          isSoma
            ? 'soma-smoke-panel shadow-[0_22px_48px_-16px_rgba(24,20,16,0.34)]'
            : 'bg-[#111113] border border-white/10 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.42)]'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-white/75 mb-1">
              <span className="w-1.5 h-1.5 rounded-full soma-dot-glow shrink-0" />
              <span>每日营养摄入 · {targets.dayModeLabel}</span>
            </div>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[36px] font-light leading-none tracking-tight">
                {totals.calories.toLocaleString()}
              </span>
              <span className="text-xs text-white/60">
                / {targets.calories.toLocaleString()} kcal
              </span>
            </div>
            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold tabular-nums">
              <span
                className={`px-2.5 py-0.5 rounded-full ${
                  isOverCal
                    ? 'bg-[#C83E31]/85 text-white'
                    : 'bg-white/12 text-[#E6E482] border border-white/15'
                }`}
              >
                {isOverCal
                  ? `超出 ${Math.abs(calRemaining)} kcal`
                  : `还可摄入 ${calRemaining} kcal`}
              </span>
            </div>
          </div>

          {/* Precision Ring Gauge */}
          <div className="relative w-[84px] h-[84px] shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 84 84" className="w-full h-full -rotate-90">
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="6"
              />
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke={isOverCal ? '#E05245' : '#E6E482'}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
              <span className="text-base font-bold leading-none">{calPct}%</span>
              <span className="text-[9px] text-white/60 mt-0.5">热量进度</span>
            </div>
          </div>
        </div>

        {/* 3-Column Macro Progress Bars */}
        <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-white/12">
          {macros.map((m) => {
            const pct = Math.min(100, Math.round((m.val / Math.max(1, m.target)) * 100))
            return (
              <div key={m.label} className="space-y-1.5 min-w-0">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-[10px] text-white/70 truncate">{m.label}</span>
                  <span className="text-[10px] font-bold text-white/90 tabular-nums">{pct}%</span>
                </div>
                <div className="text-sm font-semibold tabular-nums leading-none">
                  {m.val}
                  <span className="text-[10px] font-normal text-white/55">/{m.target}g</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/14 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-400"
                    style={{ width: `${pct}%`, backgroundColor: m.barColor }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Fitness-Linked Smart Nutrition Coach Card */}
      <div
        className={`rounded-[26px] p-4 space-y-2.5 border ${
          coachTip.tone === 'warn'
            ? 'border-[#C83E31]/25 bg-[#C83E31]/[0.06]'
            : 'glass-surface border-transparent'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
              coachTip.tone === 'warn' ? 'text-[#C83E31]' : ''
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#8C8936] shrink-0" />
            {coachTip.headline}
          </span>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className={`text-[10px] font-semibold underline underline-offset-2 shrink-0 ${mutedText}`}
          >
            调目标
          </button>
        </div>
        <p className={`text-[11px] leading-relaxed ${mutedText}`}>{coachTip.detail}</p>
        {coachTip.quickFoodIds.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {coachTip.quickFoodIds.map((id) => {
              const food = foodMap.get(id)
              if (!food) return null
              return (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => handleQuickLogCoachFood(food)}
                  className="press-scale inline-flex items-center gap-1 px-2.5 py-1 rounded-full chip-neutral text-[11px] font-semibold"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>{food.name}</span>
                  <span className={`text-[10px] tabular-nums ${mutedText}`}>
                    {food.protein >= 12 ? `蛋白${food.protein}g` : `${food.calories}千卡`}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Hydration Tracker Card */}
      <div className="glass-surface rounded-[26px] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                isLight ? 'bg-[#111113] text-[#E6E482]' : 'bg-white text-[#111113]'
              }`}
            >
              <Droplets className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold">今日饮水</div>
              <div className={`text-[11px] tabular-nums ${mutedText}`}>
                <strong className={isLight ? 'text-zinc-900' : 'text-white'}>{waterMl}</strong> /{' '}
                {targets.waterMl} ml（{waterPct}%）
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateWater(selectedDate, -250)}
              disabled={waterMl <= 0}
              className={`press-scale w-7 h-7 rounded-full chip-neutral flex items-center justify-center ${
                waterMl <= 0 ? 'opacity-30 cursor-not-allowed' : ''
              }`}
              aria-label="减少 250ml 饮水"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateWater(selectedDate, 250)}
              className="press-scale px-2.5 py-1.5 rounded-full chip-neutral text-[11px] font-bold tabular-nums"
            >
              +250ml
            </button>
            <button
              type="button"
              onClick={() => onUpdateWater(selectedDate, 500)}
              className="press-scale pill-ink px-2.5 py-1.5 rounded-full text-[11px] font-bold tabular-nums"
            >
              +500ml
            </button>
          </div>
        </div>
        <div
          className={`h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-black/[0.06]' : 'bg-white/10'}`}
        >
          <div
            className="h-full rounded-full transition-all duration-300 bg-[#6F732E]"
            style={{ width: `${waterPct}%` }}
          />
        </div>
      </div>

      {/* 6 Structured Meal Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-extrabold tracking-tight inline-flex items-center gap-1.5">
            <Utensils className="w-3.5 h-3.5" />
            按餐次记录饮食
          </h2>
          <button
            type="button"
            onClick={() => openPickerForMeal('lunch')}
            className="press-scale text-xs font-bold underline underline-offset-2"
          >
            快速添加
          </button>
        </div>

        {MEAL_SLOTS.map((slot) => {
          const items = dayLogs.filter((l) => l.mealType === slot.id)
          const subCal = Math.round(items.reduce((s, x) => s + x.calories, 0))
          const subPro = Math.round(items.reduce((s, x) => s + x.protein, 0))
          return (
            <div key={slot.id} className="glass-surface rounded-[26px] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold">{slot.name}</span>
                    {items.length > 0 && (
                      <span className={`text-[11px] font-semibold tabular-nums ${mutedText}`}>
                        {subCal} kcal · 蛋白 {subPro}g
                      </span>
                    )}
                  </div>
                  {items.length === 0 && (
                    <p className={`text-[11px] mt-0.5 truncate ${mutedText}`}>{slot.hint}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openPickerForMeal(slot.id)}
                  className="press-scale shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full chip-neutral text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  记录
                </button>
              </div>

              {items.length > 0 && (
                <div
                  className={`space-y-1.5 pt-2 border-t ${
                    isLight ? 'border-black/[0.06]' : 'border-white/[0.08]'
                  }`}
                >
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl px-3 py-2 flex items-center justify-between gap-2 ${
                        isLight ? 'bg-white/75' : 'bg-white/[0.04]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate">{item.name}</span>
                          <span className={`text-[10px] tabular-nums shrink-0 ${mutedText}`}>
                            {item.servingLabel}
                            {item.servings !== 1 ? ` × ${item.servings}` : ''}
                          </span>
                        </div>
                        <div className={`text-[10px] mt-0.5 tabular-nums ${mutedText}`}>
                          蛋白 {item.protein}g · 碳水 {item.carbs}g · 脂肪 {item.fat}g
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-extrabold tabular-nums">
                          {item.calories} <span className="text-[10px] font-normal">kcal</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteMealLog(item.id)}
                          className="press-scale p-1 rounded-full text-zinc-400 hover:text-[#C83E31]"
                          aria-label={`删除 ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* 7-Day Calorie & Protein Consistency Card */}
      <div className="glass-surface rounded-[26px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-extrabold">近 7 天热量记录趋势</h3>
            <p className={`text-[10px] mt-0.5 tabular-nums ${mutedText}`}>
              点击柱条可快速切换查看对应日期 · 目标线 {targets.calories} kcal
            </p>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5 items-end h-[88px] pt-2">
          {weeklyTrend.map((day) => {
            const isActive = day.dateKey === selectedDate
            const heightPct = day.calories > 0 ? Math.max(12, Math.min(100, day.pct)) : 6
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => setSelectedDate(day.dateKey)}
                className="flex flex-col items-center justify-end gap-1 h-full group"
              >
                <span className={`text-[9px] tabular-nums ${mutedText}`}>
                  {day.calories > 0 ? day.calories : '—'}
                </span>
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-5 rounded-full transition-all ${
                      day.calories === 0
                        ? isLight
                          ? 'bg-black/[0.06]'
                          : 'bg-white/10'
                        : isActive
                          ? isLight
                            ? 'bg-[#111113]'
                            : 'bg-[#E6E482]'
                          : day.pct > 112
                            ? 'bg-[#C83E31]/80'
                            : 'bg-[#6F732E]/75'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] font-bold tabular-nums ${
                    isActive ? (isLight ? 'text-[#111113]' : 'text-white') : mutedText
                  }`}
                >
                  {day.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ==================== FOOD PICKER & CUSTOM FOOD SHEET ==================== */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[88dvh] flex flex-col glass-sheet animate-soft-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base">记录食物</h3>
                  <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                    内置 {allFoods.length} 种常见健身食材与外食，支持自定义录入
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="p-1.5 rounded-full chip-neutral"
                  aria-label="关闭食物选择器"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Target Meal Slot Selector */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {MEAL_SLOTS.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setPickerMeal(slot.id)}
                    className={`press-scale shrink-0 px-3 py-1 rounded-full text-[11px] font-bold ${
                      pickerMeal === slot.id
                        ? isLight
                          ? 'bg-[#111113] text-white'
                          : 'bg-white text-[#111113]'
                        : 'chip-neutral'
                    }`}
                  >
                    {slot.name}
                  </button>
                ))}
              </div>

              {/* Library vs Custom Food Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-full chip-neutral">
                <button
                  type="button"
                  onClick={() => setPickerTab('library')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold ${
                    pickerTab === 'library'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  食物库 ({allFoods.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('custom')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold ${
                    pickerTab === 'custom'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  + 自定义录入
                </button>
              </div>

              {pickerTab === 'library' && (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                      placeholder="搜索鸡胸肉、米饭、蛋白粉、牛肉面..."
                      className="input-minimal w-full pl-9 pr-4 py-2.5 rounded-full text-sm outline-none"
                    />
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setPickerCategory('all')}
                      className={`press-scale shrink-0 px-3 py-1 rounded-full text-[11px] font-bold ${
                        pickerCategory === 'all'
                          ? isLight
                            ? 'bg-[#111113] text-white'
                            : 'bg-white text-[#111113]'
                          : 'chip-neutral'
                      }`}
                    >
                      全部
                    </button>
                    {FOOD_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setPickerCategory(c.id)}
                        className={`press-scale shrink-0 px-3 py-1 rounded-full text-[11px] font-bold ${
                          pickerCategory === c.id
                            ? isLight
                              ? 'bg-[#111113] text-white'
                              : 'bg-white text-[#111113]'
                            : 'chip-neutral'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {pickerTab === 'library' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-2 safe-bottom">
                {filteredFoods.map((food) => {
                  const isSelected = selectedFoodId === food.id
                  const mult = isSelected ? servings : 1
                  return (
                    <div
                      key={food.id}
                      className={`rounded-[22px] border transition ${
                        isSelected
                          ? isLight
                            ? 'bg-white border-[#111113]/25 shadow-sm'
                            : 'bg-white/[0.08] border-white/25'
                          : 'glass-surface border-transparent'
                      }`}
                    >
                      <div className="p-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedFoodId(null)
                            } else {
                              setSelectedFoodId(food.id)
                              setServings(1)
                            }
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs truncate">{food.name}</span>
                            <span className={`text-[10px] shrink-0 ${mutedText}`}>
                              {food.servingLabel}
                            </span>
                          </div>
                          <div className={`text-[10px] mt-1 tabular-nums ${mutedText}`}>
                            <strong className={isLight ? 'text-zinc-900' : 'text-white'}>
                              {food.calories} kcal
                            </strong>{' '}
                            · 蛋白 {food.protein}g · 碳水 {food.carbs}g · 脂肪 {food.fat}g
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleLogFood(food, 1, pickerMeal)}
                          className="press-scale pill-ink w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                          aria-label={`快速添加 1 份 ${food.name}`}
                          title="快速添加 1 份"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      {isSelected && (
                        <div
                          className={`px-3 pb-3 pt-2 border-t space-y-2.5 ${
                            isLight ? 'border-black/[0.06]' : 'border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-semibold ${mutedText}`}>选择份量</span>
                            <div className="flex items-center gap-1">
                              {PORTION_STEPS.map((p) => (
                                <button
                                  key={p}
                                  type="button"
                                  onClick={() => setServings(p)}
                                  className={`press-scale px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums ${
                                    servings === p
                                      ? isLight
                                        ? 'bg-[#111113] text-white'
                                        : 'bg-white text-[#111113]'
                                      : 'chip-neutral'
                                  }`}
                                >
                                  {p}份
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] tabular-nums ${mutedText}`}>
                              合计{' '}
                              <strong className={isLight ? 'text-zinc-900' : 'text-white'}>
                                {Math.round(food.calories * mult)} kcal
                              </strong>{' '}
                              · 蛋白 {Math.round(food.protein * mult * 10) / 10}g · 碳水{' '}
                              {Math.round(food.carbs * mult * 10) / 10}g
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                handleLogFood(food, mult, pickerMeal)
                                setSelectedFoodId(null)
                              }}
                              className="press-scale pill-ink px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0"
                            >
                              加入{MEAL_SLOTS.find((m) => m.id === pickerMeal)?.name}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
                {filteredFoods.length === 0 && (
                  <div className="text-center py-8 space-y-2">
                    <p className={`text-xs ${mutedText}`}>未找到匹配食物</p>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomName(pickerQuery)
                        setPickerTab('custom')
                      }}
                      className="press-scale pill-ink px-4 py-2 rounded-full text-xs font-bold"
                    >
                      去自定义录入「{pickerQuery || '新食物'}」
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleSaveCustomMeal}
                className="flex-1 overflow-y-auto p-4 space-y-3 safe-bottom"
              >
                <div className="space-y-1.5">
                  <label className={`text-xs font-bold ${mutedText}`}>食物 / 餐食名称</label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="如：自制黑椒牛排便当"
                    className="input-minimal w-full px-4 py-2.5 rounded-2xl text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className={`text-xs font-bold ${mutedText}`}>份量描述</label>
                    <input
                      type="text"
                      value={customServing}
                      onChange={(e) => setCustomServing(e.target.value)}
                      placeholder="1 份 / 200g"
                      className="input-minimal w-full px-3.5 py-2.5 rounded-2xl text-sm outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={`text-xs font-bold ${mutedText}`}>热量 (kcal)</label>
                    <input
                      type="number"
                      min="0"
                      value={customCal}
                      onChange={(e) => setCustomCal(e.target.value)}
                      className="input-minimal w-full px-3.5 py-2.5 rounded-2xl text-sm font-bold tabular-nums outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className={`text-xs font-bold ${mutedText}`}>蛋白质 (g)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={customPro}
                      onChange={(e) => setCustomPro(e.target.value)}
                      className="input-minimal w-full px-3 py-2.5 rounded-2xl text-sm font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={`text-xs font-bold ${mutedText}`}>碳水 (g)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={customCarb}
                      onChange={(e) => setCustomCarb(e.target.value)}
                      className="input-minimal w-full px-3 py-2.5 rounded-2xl text-sm font-bold tabular-nums outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={`text-xs font-bold ${mutedText}`}>脂肪 (g)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={customFat}
                      onChange={(e) => setCustomFat(e.target.value)}
                      className="input-minimal w-full px-3 py-2.5 rounded-2xl text-sm font-bold tabular-nums outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveCustomToLib}
                    onChange={(e) => setSaveCustomToLib(e.target.checked)}
                    className="rounded accent-[#111113]"
                  />
                  <span className={mutedText}>保存到我的食物库，下次一键复用</span>
                </label>

                <button
                  type="submit"
                  className="press-scale pill-ink w-full py-3 rounded-full text-sm font-bold mt-2"
                >
                  记录到「{MEAL_SLOTS.find((m) => m.id === pickerMeal)?.name}」
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== NUTRITION PROFILE & GOAL MODAL ==================== */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[86dvh] flex flex-col glass-sheet animate-soft-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">身体参数与营养目标</h3>
                <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                  基于 Mifflin-St Jeor 公式与你的训练节奏自动计算
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="p-1.5 rounded-full chip-neutral"
                aria-label="关闭营养设置"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 safe-bottom">
              {/* Goal 3-way selector */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold">当前饮食目标</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['lean_bulk', 'maintain', 'cut'] as NutritionGoal[]).map((g) => {
                    const active = profile.goal === g
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onUpdateProfile({ goal: g })}
                        className={`press-scale p-3 rounded-2xl text-left border transition ${
                          active
                            ? isLight
                              ? 'bg-[#111113] text-white border-[#111113]'
                              : 'bg-white text-[#111113] border-white'
                            : 'glass-surface border-transparent'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{NUTRITION_GOAL_META[g].label}</div>
                        <div
                          className={`text-[10px] mt-1 leading-snug ${
                            active ? 'opacity-75' : mutedText
                          }`}
                        >
                          {g === 'lean_bulk'
                            ? '微盈余增肌'
                            : g === 'maintain'
                              ? '收紧线条'
                              : '高蛋白减脂'}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Body Metrics */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className={`text-xs font-bold ${mutedText}`}>性别</label>
                  <div className="grid grid-cols-2 p-1 rounded-2xl chip-neutral">
                    {(['male', 'female'] as const).map((gen) => (
                      <button
                        key={gen}
                        type="button"
                        onClick={() => onUpdateProfile({ gender: gen })}
                        className={`py-1.5 rounded-xl text-xs font-bold ${
                          profile.gender === gen
                            ? isLight
                              ? 'bg-[#111113] text-white'
                              : 'bg-white text-[#111113]'
                            : mutedText
                        }`}
                      >
                        {gen === 'male' ? '男' : '女'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className={`text-xs font-bold ${mutedText}`}>体重 (kg)</label>
                  <input
                    type="number"
                    min="40"
                    max="180"
                    value={profile.bodyWeightKg}
                    onChange={(e) =>
                      onUpdateProfile({
                        bodyWeightKg: Math.max(40, Number(e.target.value) || DEFAULT_NUTRITION_PROFILE.bodyWeightKg),
                      })
                    }
                    className="input-minimal w-full px-3.5 py-2 rounded-2xl text-sm font-bold tabular-nums outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-xs font-bold ${mutedText}`}>身高 (cm)</label>
                  <input
                    type="number"
                    min="135"
                    max="220"
                    value={profile.heightCm}
                    onChange={(e) =>
                      onUpdateProfile({
                        heightCm: Math.max(135, Number(e.target.value) || DEFAULT_NUTRITION_PROFILE.heightCm),
                      })
                    }
                    className="input-minimal w-full px-3.5 py-2 rounded-2xl text-sm font-bold tabular-nums outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-xs font-bold ${mutedText}`}>年龄</label>
                  <input
                    type="number"
                    min="16"
                    max="80"
                    value={profile.age}
                    onChange={(e) =>
                      onUpdateProfile({
                        age: Math.max(16, Number(e.target.value) || DEFAULT_NUTRITION_PROFILE.age),
                      })
                    }
                    className="input-minimal w-full px-3.5 py-2 rounded-2xl text-sm font-bold tabular-nums outline-none"
                  />
                </div>
              </div>

              {/* Carb Cycling Toggle */}
              <div className="rounded-2xl p-3.5 glass-surface flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold">联动训练周期 · 训练日高碳 / 休息日控碳</div>
                  <p className={`text-[10px] mt-0.5 leading-snug ${mutedText}`}>
                    自动识别你的 3 练 1 休节奏，练日多给碳水充糖原，休日自动收紧热量
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ carbCycling: !profile.carbCycling })}
                  className={`press-scale shrink-0 w-12 h-7 rounded-full p-0.5 transition-colors ${
                    profile.carbCycling
                      ? isLight
                        ? 'bg-[#111113]'
                        : 'bg-[#E6E482]'
                      : isLight
                        ? 'bg-zinc-300'
                        : 'bg-zinc-700'
                  }`}
                  aria-label="切换训练日碳水循环"
                >
                  <div
                    className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                      profile.carbCycling ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Daily Water Target */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>每日饮水目标</span>
                  <span className="tabular-nums">{profile.waterTargetMl} ml</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[2000, 2500, 3000, 3500].map((ml) => (
                    <button
                      key={ml}
                      type="button"
                      onClick={() => onUpdateProfile({ waterTargetMl: ml })}
                      className={`press-scale py-2 rounded-full text-xs font-bold tabular-nums ${
                        profile.waterTargetMl === ml
                          ? isLight
                            ? 'bg-[#111113] text-white'
                            : 'bg-white text-[#111113]'
                          : 'chip-neutral'
                      }`}
                    >
                      {ml / 1000}L
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Calculated Summary Preview */}
              <div className="rounded-2xl p-3.5 bg-[#111113] text-white space-y-2 tabular-nums">
                <div className="flex items-center justify-between text-[11px] text-white/65">
                  <span>基础代谢 BMR {previewTrainTargets.bmr} kcal</span>
                  <span>日消耗 TDEE {previewTrainTargets.tdee} kcal</span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-xl bg-white/10 p-2.5">
                    <div className="text-[10px] text-[#E6E482] font-bold">训练日目标</div>
                    <div className="text-sm font-bold mt-0.5">{previewTrainTargets.calories} kcal</div>
                    <div className="text-[10px] text-white/70 mt-0.5">
                      蛋 {previewTrainTargets.protein}g · 碳 {previewTrainTargets.carbs}g · 脂{' '}
                      {previewTrainTargets.fat}g
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2.5">
                    <div className="text-[10px] text-white/70 font-bold">休息日目标</div>
                    <div className="text-sm font-bold mt-0.5">{previewRestTargets.calories} kcal</div>
                    <div className="text-[10px] text-white/70 mt-0.5">
                      蛋 {previewRestTargets.protein}g · 碳 {previewRestTargets.carbs}g · 脂{' '}
                      {previewRestTargets.fat}g
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="press-scale pill-ink w-full py-3 rounded-full text-sm font-bold"
              >
                保存目标
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
