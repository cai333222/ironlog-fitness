import type { Exercise, MuscleId, SetType, WorkoutExercise } from '../types/fitness'
import { MUSCLES } from '../data/muscles'
import type { CycleStatus } from './cycle'

export type ExerciseTier = 'heavy_compound' | 'compound' | 'isolation'

export interface RestRecommendation {
  seconds: number
  tier: ExerciseTier
  tierLabel: string
  reason: string
}

export type ConflictSeverity = 'high' | 'medium'
export type ConflictKind = 'overlap' | 'order' | 'fatigue' | 'volume_stack'

export interface WorkoutConflict {
  id: string
  kind: ConflictKind
  severity: ConflictSeverity
  title: string
  detail: string
  /** Optional 1-tap auto-fix: reorder entry at `fromIndex` to `toIndex` */
  fixReorder?: {
    fromIndex: number
    toIndex: number
    buttonLabel: string
  }
  /** Optional 1-tap substitute recommendation: replace entry at `replaceIndex` with `replacementEx` */
  fixReplace?: {
    replaceIndex: number
    replacementEx: Exercise
    buttonLabel: string
  }
}

export interface ExerciseRecommendation {
  exercise: Exercise
  tag: string
  reason: string
}

export interface CandidateStatus {
  conflictTag: string | null
  severity: 'high' | 'medium' | null
}

/** Heavy movement-angle families where pairing two in one session causes direct overlap / joint strain */
const HEAVY_OVERLAP_FAMILIES: { id: string; label: string; ids: string[]; tip: string }[] = [
  {
    id: 'flat_free_press',
    label: '平板自由推胸',
    ids: ['barbell_bench_press', 'dumbbell_bench_press'],
    tip: '两者同为平板自由推胸轨迹，建议保留 1 个，另一个换成上斜卧推或夹胸孤立。',
  },
  {
    id: 'incline_press',
    label: '上斜推胸',
    ids: ['incline_barbell_press', 'incline_dumbbell_press', 'smith_incline_press'],
    tip: '两个动作均主攻上斜推胸，连续安排易导致肩前束提前力竭，建议选 1 个即可。',
  },
  {
    id: 'overhead_press',
    label: '过顶肩推',
    ids: ['overhead_barbell_press', 'seated_db_shoulder_press', 'arnold_press'],
    tip: '多个过顶推举高度重叠，容易过度消耗三角肌前束与三头，建议留 1 个搭配侧平举和后束。',
  },
  {
    id: 'axial_squat',
    label: '负重脊柱深蹲',
    ids: ['barbell_squat', 'front_squat', 'smith_squat'],
    tip: '同一次安排两种负重深蹲对下背与中枢神经负担极大，建议换成腿举或腿屈伸互补。',
  },
  {
    id: 'barbell_hinge',
    label: '大重量硬拉铰链',
    ids: ['conventional_deadlift', 'romanian_deadlift'],
    tip: '传统硬拉与 RDL 均重度消耗下背竖脊肌，同日连练风险偏高，建议二选一并配坐姿腿弯举。',
  },
  {
    id: 'leg_curl_dup',
    label: '孤立腿弯举',
    ids: ['seated_leg_curl', 'lying_leg_curl'],
    tip: '坐姿与俯卧腿弯举功能接近，建议保留 1 个，另一个换成 RDL 或臀推覆盖髋伸动作。',
  },
  {
    id: 'vertical_wide_pull',
    label: '宽距垂直下拉',
    ids: ['pull_up', 'lat_pulldown'],
    tip: '引体向上与宽握高位下拉发力轨迹几乎一致，若想增加背阔容量，建议把其一换成划船或直臂下压。',
  },
]

const HEAVY_COMPOUND_180 = new Set([
  'barbell_squat',
  'front_squat',
  'conventional_deadlift',
  'romanian_deadlift',
])

const HEAVY_COMPOUND_150 = new Set([
  'barbell_bench_press',
  'incline_barbell_press',
  'barbell_row',
  't_bar_row',
  'overhead_barbell_press',
  'pull_up',
  'chest_dips',
  'triceps_dips',
  'leg_press',
  'hack_squat',
  'smith_squat',
  'barbell_hip_thrust',
  'close_grip_bench_press',
])

const MEDIUM_COMPOUND_120 = new Set([
  'incline_dumbbell_press',
  'dumbbell_bench_press',
  'smith_incline_press',
  'seated_db_shoulder_press',
  'arnold_press',
  'single_arm_db_row',
  'bulgarian_split_squat',
  'walking_lunge',
])

const MEDIUM_COMPOUND_90 = new Set([
  'machine_chest_press',
  'push_up',
  'lat_pulldown',
  'neutral_lat_pulldown',
  'seated_cable_row',
  'chest_supported_row',
  'back_extension',
])

const ISOLATION_IDS = new Set([
  'pec_deck_fly',
  'cable_fly',
  'straight_arm_pulldown',
  'barbell_shrug',
  'dumbbell_lateral_raise',
  'cable_lateral_raise',
  'machine_lateral_raise',
  'face_pull',
  'reverse_pec_deck',
  'bent_over_rear_delt_fly',
  'barbell_curl',
  'dumbbell_curl',
  'hammer_curl',
  'incline_dumbbell_curl',
  'preacher_curl',
  'cable_biceps_curl',
  'cable_triceps_pushdown',
  'overhead_cable_extension',
  'skull_crusher',
  'leg_extension',
  'seated_leg_curl',
  'lying_leg_curl',
  'standing_calf_raise',
  'seated_calf_raise',
  'hanging_leg_raise',
  'cable_crunch',
  'ab_wheel_rollout',
  'plank',
  'russian_twist',
  'reverse_crunch',
])

export function getExerciseTier(ex: Exercise): ExerciseTier {
  if (HEAVY_COMPOUND_180.has(ex.id) || HEAVY_COMPOUND_150.has(ex.id)) return 'heavy_compound'
  if (MEDIUM_COMPOUND_120.has(ex.id) || MEDIUM_COMPOUND_90.has(ex.id)) return 'compound'
  if (ISOLATION_IDS.has(ex.id)) return 'isolation'
  // Heuristic for user-created custom exercises
  if (ex.equipment === 'barbell' && ex.secondaryMuscles.length >= 1) return 'heavy_compound'
  if (ex.secondaryMuscles.length >= 1 && ex.primaryMuscle !== 'core') return 'compound'
  return 'isolation'
}

/**
 * Computes sports-science rest duration tailored to the specific movement, set type, and rep range.
 */
export function getExerciseRestRecommendation(
  ex: Exercise,
  setType: SetType = 'working',
  reps?: number,
): RestRecommendation {
  const tier = getExerciseTier(ex)

  if (setType === 'warmup') {
    return {
      seconds: 45,
      tier,
      tierLabel: '热身短休',
      reason: '热身组仅激活神经与关节，短休 45 秒即可进入下一组',
    }
  }

  let baseSec = 60
  let tierLabel = '孤立/小肌群'
  let reason = '单关节孤立动作代谢恢复快，60 秒即可保持泵感与张力'

  if (HEAVY_COMPOUND_180.has(ex.id)) {
    baseSec = 180
    tierLabel = '核心大重量'
    reason = '深蹲/硬拉对神经与心肺消耗极大，建议充分休息 3 分钟保证安全与力量输出'
  } else if (tier === 'heavy_compound') {
    baseSec = 150
    tierLabel = '多关节大复合'
    reason = '大重量复合动作需要约 2.5 分钟恢复 ATP-CP 供能，下一组推拉更稳'
  } else if (MEDIUM_COMPOUND_120.has(ex.id)) {
    baseSec = 120
    tierLabel = '自由重量复合'
    reason = '哑铃/单腿复合动作兼顾稳定与力量，休息 2 分钟收益最高'
  } else if (tier === 'compound') {
    baseSec = 90
    tierLabel = '器械/绳索复合'
    reason = '轨迹稳定的复合拉/推动作，休息 90 秒即可兼顾质量与效率'
  }

  if (setType === 'drop') {
    return {
      seconds: Math.min(75, baseSec),
      tier,
      tierLabel: '递减组',
      reason: '递减组强调代谢压力，保持较短组间休息',
    }
  }

  if (setType === 'failure' && tier !== 'isolation') {
    return {
      seconds: Math.min(210, baseSec + 30),
      tier,
      tierLabel: `${tierLabel} · 力竭`,
      reason: '力竭组神经疲劳高，额外多休 30 秒保证后续组质量',
    }
  }

  if (reps && reps > 0 && reps <= 6 && tier !== 'isolation') {
    return {
      seconds: Math.min(210, baseSec + 30),
      tier,
      tierLabel: `${tierLabel} · 大重量`,
      reason: '≤6 次大重量力量组，增加 30 秒休息以恢复最大募集能力',
    }
  }

  return { seconds: baseSec, tier, tierLabel, reason }
}

/** Format seconds cleanly as e.g. "60s", "90s", "2m30s", "3m" */
export function formatRestCompact(sec: number): string {
  if (sec < 120) return `${sec}s`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s === 0 ? `${m}m` : `${m}m${s}s`
}

type RecoveryMap = Record<
  MuscleId,
  { lastTrainedAt: number | null; hoursSinceLast: number | null; hoursRemaining: number; recoveryPercent: number }
>

function findComplementarySubstitute(
  conflictEx: Exercise,
  replaceIndex: number,
  resolved: { entry: WorkoutExercise; idx: number; ex: Exercise }[],
  allExercises: Exercise[],
  recoveryMap: RecoveryMap,
): Exercise | undefined {
  const remaining = resolved.filter((r) => r.idx !== replaceIndex)
  const remainingIds = new Set(remaining.map((r) => r.ex.id))

  // Block ALL movement-angle families already occupied by remaining exercises (plus conflictEx's own family)
  const blockedFamilyIds = new Set<string>()
  for (const fam of HEAVY_OVERLAP_FAMILIES) {
    if (fam.ids.includes(conflictEx.id) || remaining.some((r) => fam.ids.includes(r.ex.id))) {
      fam.ids.forEach((id) => blockedFamilyIds.add(id))
    }
  }
  const hasSquat = remaining.some((r) => ['barbell_squat', 'front_squat'].includes(r.ex.id))
  const hasDeadlift = remaining.some((r) => r.ex.id === 'conventional_deadlift')
  if (hasSquat) blockedFamilyIds.add('conventional_deadlift')
  if (hasDeadlift) {
    blockedFamilyIds.add('barbell_squat')
    blockedFamilyIds.add('front_squat')
  }

  // Track muscle counts and earlier isolation exercises to avoid creating volume or order conflicts
  const muscleCounts = new Map<MuscleId, number>()
  for (const r of remaining) {
    muscleCounts.set(r.ex.primaryMuscle, (muscleCounts.get(r.ex.primaryMuscle) ?? 0) + 1)
  }
  const earlierTricepIso = remaining.some(
    (r) => r.idx < replaceIndex && r.ex.primaryMuscle === 'triceps' && getExerciseTier(r.ex) === 'isolation',
  )
  const earlierBicepIso = remaining.some(
    (r) => r.idx < replaceIndex && r.ex.primaryMuscle === 'biceps' && getExerciseTier(r.ex) === 'isolation',
  )
  const earlierIsoMuscles = new Set(
    remaining
      .filter((r) => r.idx < replaceIndex && getExerciseTier(r.ex) === 'isolation')
      .map((r) => r.ex.primaryMuscle),
  )

  const isCleanCandidate = (cand: Exercise): boolean => {
    if (remainingIds.has(cand.id) || blockedFamilyIds.has(cand.id)) return false
    if ((recoveryMap[cand.primaryMuscle]?.recoveryPercent ?? 100) < 75) return false
    if ((muscleCounts.get(cand.primaryMuscle) ?? 0) >= 4) return false

    const tier = getExerciseTier(cand)
    if (
      earlierTricepIso &&
      (cand.primaryMuscle === 'chest' || cand.primaryMuscle === 'shoulders_front') &&
      tier !== 'isolation'
    ) {
      return false
    }
    if (
      earlierBicepIso &&
      (cand.primaryMuscle === 'back_lats' || cand.primaryMuscle === 'back_upper') &&
      tier !== 'isolation'
    ) {
      return false
    }
    if (tier === 'heavy_compound' && earlierIsoMuscles.has(cand.primaryMuscle)) {
      return false
    }
    return true
  }

  const clean = allExercises.filter(isCleanCandidate)
  if (clean.length === 0) return undefined

  // Priority 1: Same primary muscle (distinct non-overlapping angle) if under 3 exercises for that muscle
  if ((muscleCounts.get(conflictEx.primaryMuscle) ?? 0) < 3) {
    const sameMuscle = clean.find((c) => c.primaryMuscle === conflictEx.primaryMuscle)
    if (sameMuscle) return sameMuscle
  }

  // Priority 2: Biomechanically paired complementary muscles (prefer muscles with < 2 exercises so far)
  const pairedMuscles: Record<MuscleId, MuscleId[]> = {
    chest: ['shoulders_rear', 'triceps', 'shoulders_side', 'core'],
    back_lats: ['back_upper', 'shoulders_rear', 'biceps', 'core'],
    back_upper: ['back_lats', 'shoulders_rear', 'biceps', 'core'],
    shoulders_front: ['shoulders_side', 'shoulders_rear', 'triceps', 'core'],
    shoulders_side: ['shoulders_rear', 'triceps', 'core'],
    shoulders_rear: ['shoulders_side', 'core'],
    biceps: ['core', 'shoulders_rear'],
    triceps: ['shoulders_rear', 'core'],
    quads: ['hamstrings', 'glutes', 'calves', 'core'],
    hamstrings: ['glutes', 'calves', 'quads', 'core'],
    glutes: ['hamstrings', 'calves', 'core'],
    calves: ['core', 'glutes'],
    core: ['shoulders_rear', 'calves'],
  }

  const preferredOrder = pairedMuscles[conflictEx.primaryMuscle] ?? ['core']
  for (const targetMuscle of preferredOrder) {
    if ((muscleCounts.get(targetMuscle) ?? 0) >= 2) continue
    const match = clean.find((c) => c.primaryMuscle === targetMuscle)
    if (match) return match
  }

  // Priority 3: Core finisher or any remaining clean exercise in same region
  return (
    clean.find((c) => c.primaryMuscle === 'core') ??
    clean.find((c) => MUSCLES[c.primaryMuscle].region === MUSCLES[conflictEx.primaryMuscle].region) ??
    clean[0]
  )
}

/**
 * Analyzes an active workout's exercise list for biomechanical overlaps,
 * bad sequencing (isolation/synergist pre-fatigue before heavy compounds),
 * fatigued-muscle recovery clashes, and single-muscle over-stacking.
 */
export function analyzeWorkoutConflicts(
  entries: WorkoutExercise[],
  exerciseMap: Map<string, Exercise>,
  allExercises: Exercise[],
  recoveryMap: RecoveryMap,
): WorkoutConflict[] {
  const resolved = entries
    .map((entry, idx) => ({ entry, idx, ex: exerciseMap.get(entry.exerciseId) }))
    .filter((x): x is { entry: WorkoutExercise; idx: number; ex: Exercise } => Boolean(x.ex))

  if (resolved.length === 0) return []

  const conflicts: WorkoutConflict[] = []
  const activeIdSet = new Set(resolved.map((r) => r.ex.id))

  // 1. Heavy Same-Angle Overlap Check
  for (const fam of HEAVY_OVERLAP_FAMILIES) {
    const matched = resolved.filter((r) => fam.ids.includes(r.ex.id))
    if (matched.length >= 2) {
      const first = matched[0]
      const second = matched[1]
      const sub = findComplementarySubstitute(second.ex, second.idx, resolved, allExercises, recoveryMap)
      conflicts.push({
        id: `overlap_${fam.id}`,
        kind: 'overlap',
        severity: 'high',
        title: `动作轨迹冲突：${first.ex.name} 与 ${second.ex.name}`,
        detail: fam.tip,
        fixReplace: sub
          ? {
              replaceIndex: second.idx,
              replacementEx: sub,
              buttonLabel: `把后者换成「${sub.name}」`,
            }
          : undefined,
      })
    }
  }

  // 1b. Spinal Fatigue Clash: Squat + Conventional Deadlift in same workout
  const squatItem = resolved.find((r) => ['barbell_squat', 'front_squat'].includes(r.ex.id))
  const deadliftItem = resolved.find((r) => r.ex.id === 'conventional_deadlift')
  if (squatItem && deadliftItem) {
    const sub = exerciseMap.get('seated_leg_curl')
    conflicts.push({
      id: 'overlap_spinal_squat_dl',
      kind: 'overlap',
      severity: 'high',
      title: `下背负荷冲突：${squatItem.ex.name} 与 传统杠铃硬拉`,
      detail: '同一次训练连做大重量深蹲与传统硬拉会让腰椎和中枢神经极度疲劳，建议错开安排或将硬拉换成坐姿腿弯举。',
      fixReplace:
        sub && !activeIdSet.has(sub.id)
          ? {
              replaceIndex: deadliftItem.idx,
              replacementEx: sub,
              buttonLabel: `换为「${sub.name}」护腰`,
            }
          : undefined,
    })
  }

  // 2. Order / Pre-Fatigue Conflicts
  // 2a. Triceps isolation BEFORE Chest / Front-Delt pressing
  const firstTricepIso = resolved.find(
    (r) => r.ex.primaryMuscle === 'triceps' && getExerciseTier(r.ex) === 'isolation',
  )
  const laterPress = firstTricepIso
    ? resolved.find(
        (r) =>
          r.idx > firstTricepIso.idx &&
          (r.ex.primaryMuscle === 'chest' || r.ex.primaryMuscle === 'shoulders_front') &&
          getExerciseTier(r.ex) !== 'isolation',
      )
    : undefined
  if (firstTricepIso && laterPress) {
    conflicts.push({
      id: `order_triceps_${firstTricepIso.entry.id}`,
      kind: 'order',
      severity: 'high',
      title: `动作顺序冲突：先练了「${firstTricepIso.ex.name}」`,
      detail: `提前孤立练肱三头肌会让它先力竭，导致后面的「${laterPress.ex.name}」推不起来、胸/肩刺激大打折扣。`,
      fixReorder: {
        fromIndex: laterPress.idx,
        toIndex: firstTricepIso.idx,
        buttonLabel: `把「${laterPress.ex.name}」调到前面`,
      },
    })
  }

  // 2b. Biceps isolation BEFORE Back compound pulling
  const firstBicepIso = resolved.find(
    (r) => r.ex.primaryMuscle === 'biceps' && getExerciseTier(r.ex) === 'isolation',
  )
  const laterBackPull = firstBicepIso
    ? resolved.find(
        (r) =>
          r.idx > firstBicepIso.idx &&
          (r.ex.primaryMuscle === 'back_lats' || r.ex.primaryMuscle === 'back_upper') &&
          getExerciseTier(r.ex) !== 'isolation',
      )
    : undefined
  if (firstBicepIso && laterBackPull) {
    conflicts.push({
      id: `order_biceps_${firstBicepIso.entry.id}`,
      kind: 'order',
      severity: 'high',
      title: `动作顺序冲突：先练了「${firstBicepIso.ex.name}」`,
      detail: `二头肌是练背的协同肌，先做弯举会让小臂和二头先酸胀，后面的「${laterBackPull.ex.name}」很难拉到位。`,
      fixReorder: {
        fromIndex: laterBackPull.idx,
        toIndex: firstBicepIso.idx,
        buttonLabel: `把「${laterBackPull.ex.name}」调到前面`,
      },
    })
  }

  // 2c. Same-Muscle Isolation BEFORE Heavy Compound (e.g. Pec Deck Fly before Barbell Bench)
  for (const r of resolved) {
    if (getExerciseTier(r.ex) !== 'isolation') continue
    const laterHeavySameMuscle = resolved.find(
      (other) =>
        other.idx > r.idx &&
        other.ex.primaryMuscle === r.ex.primaryMuscle &&
        getExerciseTier(other.ex) === 'heavy_compound',
    )
    if (laterHeavySameMuscle) {
      conflicts.push({
        id: `order_iso_before_heavy_${r.entry.id}`,
        kind: 'order',
        severity: 'medium',
        title: `发力顺序建议：「${laterHeavySameMuscle.ex.name}」应排在「${r.ex.name}」前`,
        detail: `先做大重量多关节复合动作、再做单关节孤立收尾，能发挥更大力量并降低关节代偿风险。`,
        fixReorder: {
          fromIndex: laterHeavySameMuscle.idx,
          toIndex: r.idx,
          buttonLabel: `一键将「${laterHeavySameMuscle.ex.name}」置前`,
        },
      })
      break
    }
  }

  // 3. Fatigued-Muscle Recovery Conflict (< 60% recovered)
  const flaggedFatigueMuscles = new Set<MuscleId>()
  for (const r of resolved) {
    const mId = r.ex.primaryMuscle
    if (flaggedFatigueMuscles.has(mId)) continue
    const rec = recoveryMap[mId]
    if (rec && rec.recoveryPercent < 60) {
      flaggedFatigueMuscles.add(mId)
      conflicts.push({
        id: `fatigue_${mId}`,
        kind: 'fatigue',
        severity: 'high',
        title: `恢复冲突：「${MUSCLES[mId].name}」当前仅恢复 ${rec.recoveryPercent}%`,
        detail: `该部位约 ${rec.hoursRemaining} 小时后才满血，现在安排「${r.ex.name}」容易累积过度疲劳，建议适当减轻重量/组数或换练已满血部位。`,
      })
    }
  }

  // 4. Single-Muscle Over-Stacking Check (>= 5 exercises or >= 17 planned working sets on one muscle)
  const setsPerMuscle = new Map<MuscleId, { exCount: number; setCount: number }>()
  for (const r of resolved) {
    const cur = setsPerMuscle.get(r.ex.primaryMuscle) ?? { exCount: 0, setCount: 0 }
    cur.exCount += 1
    cur.setCount += r.entry.sets.filter((s) => s.type !== 'warmup').length
    setsPerMuscle.set(r.ex.primaryMuscle, cur)
  }
  for (const [mId, info] of setsPerMuscle.entries()) {
    if (info.exCount >= 5 || info.setCount >= 17) {
      conflicts.push({
        id: `stack_${mId}`,
        kind: 'volume_stack',
        severity: 'medium',
        title: `单部位动作偏多：${MUSCLES[mId].name} 已排 ${info.exCount} 个动作（${info.setCount} 组）`,
        detail: '单次训练同一部位超过 14–16 组后后半程易出现垃圾容量，建议精选 3–4 个不同角度动作提质控重。',
      })
    }
  }

  return conflicts
}

/** Lightweight live conflict badge for ExercisePickerModal BEFORE the user adds an exercise */
export function checkCandidateConflict(
  candidate: Exercise,
  alreadyAddedIds: string[],
  exerciseMap: Map<string, Exercise>,
  recoveryMap: RecoveryMap,
): CandidateStatus {
  if (alreadyAddedIds.includes(candidate.id)) {
    return { conflictTag: null, severity: null }
  }

  // 1. Fatigued primary muscle (< 60%)
  const rec = recoveryMap[candidate.primaryMuscle]
  if (rec && rec.recoveryPercent < 60) {
    return {
      conflictTag: `恢复仅 ${rec.recoveryPercent}%`,
      severity: 'high',
    }
  }

  // 2. Heavy same-angle overlap with an already-added exercise
  for (const fam of HEAVY_OVERLAP_FAMILIES) {
    if (!fam.ids.includes(candidate.id)) continue
    const existing = alreadyAddedIds.find((id) => fam.ids.includes(id))
    if (existing) {
      const existingName = exerciseMap.get(existing)?.name
      return {
        conflictTag: existingName ? `与${existingName.slice(0, 4)}重叠` : '轨迹重叠',
        severity: 'high',
      }
    }
  }

  // 3. Squat + Deadlift clash
  if (
    candidate.id === 'conventional_deadlift' &&
    alreadyAddedIds.some((id) => id === 'barbell_squat' || id === 'front_squat')
  ) {
    return { conflictTag: '与深蹲下背冲突', severity: 'high' }
  }
  if (
    (candidate.id === 'barbell_squat' || candidate.id === 'front_squat') &&
    alreadyAddedIds.includes('conventional_deadlift')
  ) {
    return { conflictTag: '与硬拉下背冲突', severity: 'high' }
  }

  return { conflictTag: null, severity: null }
}

/**
 * Recommends 2–3 complementary, non-conflicting exercises tailored to the current workout
 * (missing angle, synergist finisher, balance muscle) or to today's cycle slot when empty.
 */
export function recommendComplementaryExercises(
  alreadyAddedIds: string[],
  allExercises: Exercise[],
  exerciseMap: Map<string, Exercise>,
  recoveryMap: RecoveryMap,
  cycleStatus?: CycleStatus,
  limit = 3,
): ExerciseRecommendation[] {
  const addedSet = new Set(alreadyAddedIds)
  const addedExs = alreadyAddedIds
    .map((id) => exerciseMap.get(id))
    .filter((x): x is Exercise => Boolean(x))

  const recs: ExerciseRecommendation[] = []
  const pickedIds = new Set<string>()

  const tryPush = (exId: string, tag: string, reason: string) => {
    if (recs.length >= limit || addedSet.has(exId) || pickedIds.has(exId)) return
    const ex = exerciseMap.get(exId)
    if (!ex) return
    const status = checkCandidateConflict(ex, alreadyAddedIds, exerciseMap, recoveryMap)
    if (status.severity === 'high') return
    pickedIds.add(exId)
    recs.push({ exercise: ex, tag, reason })
  }

  // Case A: Empty workout -> suggest clean starter anchors matching today's cycle day
  if (addedExs.length === 0) {
    const slotLabel = cycleStatus?.currentSlot.shortLabel
    if (slotLabel === '背' || slotLabel === '拉') {
      tryPush('lat_pulldown', '背阔首选', '宽握垂直下拉打开背阔宽度，热身顺手')
      tryPush('seated_cable_row', '中背厚度', '水平划船与下拉互补，强化中背立体度')
      tryPush('face_pull', '护肩后束', '拉日顺带强化肩后束与肩袖稳定')
    } else if (slotLabel === '肩') {
      tryPush('seated_db_shoulder_press', '肩部核心', '大重量坐姿哑铃推举作为肩日开场主力')
      tryPush('dumbbell_lateral_raise', '打造肩宽', '中束孤立必备，决定视觉肩宽')
      tryPush('reverse_pec_deck', '立体后束', '补齐后束让三角肌三维饱满')
    } else if (slotLabel === '腿' || slotLabel === '下') {
      tryPush('barbell_squat', '下肢王牌', '深蹲作为下肢复合核心最先完成')
      tryPush('romanian_deadlift', '后链平衡', '补齐腘绳肌与臀部，平衡前后链')
      tryPush('standing_calf_raise', '小腿收尾', '补强小腿线条与踝关节稳定')
    } else {
      tryPush('barbell_bench_press', '胸部主力', '经典平板卧推作为开场复合大重量')
      tryPush('incline_dumbbell_press', '上胸立体', '30° 上斜哑铃填补锁骨下缘饱满度')
      tryPush('pec_deck_fly', '孤立夹胸', '固定器械安全顶峰收缩，与卧推互补')
    }
    return recs
  }

  const primarySet = new Set(addedExs.map((e) => e.primaryMuscle))
  const hasAny = (ids: string[]) => ids.some((id) => addedSet.has(id))

  // Case B: Chest-focused workout
  if (primarySet.has('chest')) {
    if (!hasAny(['incline_dumbbell_press', 'incline_barbell_press', 'smith_incline_press'])) {
      tryPush('incline_dumbbell_press', '补齐上胸', '目前偏平板推胸，加一个上斜角度让胸型更立体')
    }
    if (!hasAny(['pec_deck_fly', 'cable_fly'])) {
      tryPush('pec_deck_fly', '孤立内收', '卧推后补一组夹胸孤立，加强胸中缝收缩感')
    }
    if (!primarySet.has('triceps')) {
      tryPush('cable_triceps_pushdown', '顺带三头', '推胸已预热肱三头肌，顺手收尾三头性价比最高')
      tryPush('overhead_cable_extension', '拉伸长头', '过顶臂屈伸充分拉伸三头长头，与下压互补')
    }
  }

  // Case C: Back-focused workout
  if (primarySet.has('back_lats') || primarySet.has('back_upper')) {
    if (!hasAny(['seated_cable_row', 'barbell_row', 'chest_supported_row', 'single_arm_db_row', 't_bar_row'])) {
      tryPush('seated_cable_row', '补齐厚度', '目前偏下拉加宽，补一个水平划船提升背部厚度')
    }
    if (!hasAny(['lat_pulldown', 'neutral_lat_pulldown', 'pull_up'])) {
      tryPush('lat_pulldown', '补齐宽度', '划船搭配垂直下拉，背阔肌上下沿覆盖更全')
    }
    if (!primarySet.has('shoulders_rear')) {
      tryPush('face_pull', '后束护肩', '背日顺带做绳索面拉，改善圆肩且和划船衔接顺畅')
    }
    if (!primarySet.has('biceps')) {
      tryPush('hammer_curl', '顺带二头', '锤式弯举兼顾肱肌与前臂，作为背日收尾很高效')
    }
  }

  // Case D: Shoulders-focused workout
  if (
    primarySet.has('shoulders_front') ||
    primarySet.has('shoulders_side') ||
    primarySet.has('shoulders_rear')
  ) {
    if (!primarySet.has('shoulders_side')) {
      tryPush('dumbbell_lateral_raise', '中束肩宽', '补齐三角肌中束，让肩部横向轮廓更明显')
    }
    if (!primarySet.has('shoulders_rear')) {
      tryPush('reverse_pec_deck', '补齐后束', '肩日容易前重后轻，加反向飞鸟平衡肩袖')
      tryPush('face_pull', '护肩外旋', '绳索面拉同时强化后束与外旋肌群')
    }
    if (!primarySet.has('shoulders_front')) {
      tryPush('seated_db_shoulder_press', '肩部复合', '补一个坐姿推举提升肩部整体推力与饱满度')
    }
  }

  // Case E: Legs-focused workout
  if (primarySet.has('quads') || primarySet.has('hamstrings') || primarySet.has('glutes')) {
    if (!primarySet.has('hamstrings')) {
      tryPush('romanian_deadlift', '平衡后链', '补齐腘绳肌与臀部，避免大腿前强后弱伤膝盖')
      tryPush('seated_leg_curl', '孤立后侧', '坐姿腿弯举充分拉伸腘绳肌，不压腰背')
    }
    if (!primarySet.has('glutes')) {
      tryPush('barbell_hip_thrust', '臀部强化', '专项刺激臀大肌，提升下肢爆发与体态')
    }
    if (!primarySet.has('calves')) {
      tryPush('standing_calf_raise', '小腿补强', '练腿收尾 3 组提踵，下肢比例更协调')
    }
  }

  // Case F: Universal high-value finisher (rear delt / core) if slots remain
  if (!primarySet.has('core')) {
    tryPush('hanging_leg_raise', '核心收尾', '训练末尾补 3 组悬垂举腿，强化下腹与脊柱稳定')
    tryPush('cable_crunch', '负重核心', '绳索卷腹方便渐进加重，不占额外训练日')
  }
  if (!primarySet.has('shoulders_rear')) {
    tryPush('face_pull', '体态平衡', '万能肩后束动作，几乎与所有上肢日都兼容')
  }

  // Fallback: pick any recovered non-conflicting movement
  if (recs.length < limit) {
    for (const ex of allExercises) {
      if (recs.length >= limit) break
      if (addedSet.has(ex.id) || pickedIds.has(ex.id)) continue
      const status = checkCandidateConflict(ex, alreadyAddedIds, exerciseMap, recoveryMap)
      if (status.severity === 'high') continue
      if ((recoveryMap[ex.primaryMuscle]?.recoveryPercent ?? 100) >= 85) {
        tryPush(ex.id, '满血推荐', `${MUSCLES[ex.primaryMuscle].name}已满血恢复，可按需搭配`)
      }
    }
  }

  return recs
}
