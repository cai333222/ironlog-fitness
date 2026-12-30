export type MuscleRegionId = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core'

export type MuscleId =
  | 'chest'
  | 'back_lats'
  | 'back_upper'
  | 'shoulders_front'
  | 'shoulders_side'
  | 'shoulders_rear'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'

export type EquipmentType = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight'

export type MovementPattern = 'push' | 'pull' | 'legs_quad' | 'legs_hinge' | 'core'

export type SetType = 'working' | 'warmup' | 'failure' | 'drop'

export interface MuscleInfo {
  id: MuscleId
  name: string
  shortName: string
  region: MuscleRegionId
  regionName: string
  weeklyMin: number
  weeklyMax: number
  recoveryHours: number
  isMajor: boolean
}

export interface Exercise {
  id: string
  name: string
  enName: string
  primaryMuscle: MuscleId
  secondaryMuscles: MuscleId[]
  equipment: EquipmentType
  movementPattern: MovementPattern
  cues: string[]
  isCustom?: boolean
}

export interface WorkoutSet {
  id: string
  weight: number
  reps: number
  type: SetType
  completed: boolean
  completedAt?: number
}

export interface WorkoutExercise {
  id: string
  exerciseId: string
  sets: WorkoutSet[]
  note?: string
}

export interface WorkoutSession {
  id: string
  name: string
  startedAt: number
  endedAt: number
  exercises: WorkoutExercise[]
  note?: string
  isDemo?: boolean
  warmupsCompleted?: number
}

export interface ActiveWorkout {
  id: string
  name: string
  startedAt: number
  exercises: WorkoutExercise[]
  note?: string
  /** Optional custom list of pre-workout warm-up drill IDs for this session */
  warmupIds?: string[]
  /** IDs of pre-workout warm-up drills checked off during this session */
  completedWarmupIds?: string[]
}

export interface WorkoutTemplate {
  id: string
  name: string
  subtitle: string
  tag: string
  exerciseIds: string[]
  defaultSets: number
  isCustom?: boolean
}

export type ProgressionMode = 'double' | 'linear' | 'off'

export type ScheduleMode = 'flexible' | 'cycle' | 'weekly'

export type PreferredSplit =
  | 'chest_back_shoulders'
  | 'ppl'
  | 'upper_lower'
  | 'fullbody'
  | 'free'

export type AppTheme = 'soma' | 'light' | 'dark'

export interface UserSettings {
  unit: 'kg' | 'lb'
  defaultRestSeconds: number
  smartRestTimer?: boolean
  countSecondaryMuscles: boolean
  theme: AppTheme
  scheduleMode: ScheduleMode
  cycleTrainDays: number
  cycleRestDays: number
  weeklyGoalDays: number
  progressionMode: ProgressionMode
  targetRepMin: number
  targetRepMax: number
  preferredSplit: PreferredSplit
  onboardingDone: boolean
}

export type AdviceSeverity = 'high' | 'medium' | 'positive' | 'info'

export type AdviceCategory = 'overload' | 'balance' | 'volume' | 'recovery' | 'habit'

export interface AdviceItem {
  id: string
  category: AdviceCategory
  severity: AdviceSeverity
  title: string
  summary: string
  action: string
  relatedMuscles?: MuscleId[]
  suggestedExerciseIds?: string[]
  metricBadge?: string
}

export interface TemplateOverride {
  exerciseIds: string[]
  defaultSets?: number
  adjustmentNote?: string
  updatedAt: number
}

export type NutritionGoal = 'lean_bulk' | 'maintain' | 'cut'

export type MealSlot =
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'pre_workout'
  | 'post_workout'
  | 'snack'

export type FoodCategory =
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'veggie_fruit'
  | 'peri_workout'
  | 'dining_out'

export interface FoodItem {
  id: string
  name: string
  category: FoodCategory
  servingLabel: string
  calories: number
  protein: number
  carbs: number
  fat: number
  isCustom?: boolean
}

export interface MealLogEntry {
  id: string
  dateKey: string
  mealType: MealSlot
  foodId: string
  name: string
  servingLabel: string
  servings: number
  calories: number
  protein: number
  carbs: number
  fat: number
  createdAt: number
}

export interface NutritionProfile {
  bodyWeightKg: number
  heightCm: number
  age: number
  gender: 'male' | 'female'
  goal: NutritionGoal
  carbCycling: boolean
  waterTargetMl: number
}

export interface AppState {
  sessions: WorkoutSession[]
  activeWorkout: ActiveWorkout | null
  customExercises: Exercise[]
  customTemplates: WorkoutTemplate[]
  templateOverrides?: Record<string, TemplateOverride>
  nutritionProfile?: NutritionProfile
  mealLogs?: MealLogEntry[]
  waterLogs?: Record<string, number>
  customFoods?: FoodItem[]
  settings: UserSettings
}
