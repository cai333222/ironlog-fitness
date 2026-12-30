import type { Exercise, MuscleId } from '../types/fitness'

export type AnimationRigType =
  | 'bench_press'
  | 'chest_fly'
  | 'machine_press'
  | 'dips'
  | 'pushup'
  | 'pullup'
  | 'lat_pulldown'
  | 'bent_row'
  | 'seated_row'
  | 'straight_arm_pulldown'
  | 'deadlift'
  | 'back_extension'
  | 'shrug'
  | 'overhead_press'
  | 'lateral_raise'
  | 'rear_delt_pull'
  | 'biceps_curl'
  | 'triceps_pushdown'
  | 'triceps_overhead'
  | 'skull_crusher'
  | 'squat'
  | 'leg_press'
  | 'split_squat'
  | 'leg_extension'
  | 'leg_curl_seated'
  | 'leg_curl_lying'
  | 'hip_thrust'
  | 'calf_raise'
  | 'hanging_leg_raise'
  | 'cable_crunch'
  | 'ab_wheel'
  | 'plank'
  | 'russian_twist'
  | 'reverse_crunch'

export interface ExerciseAnimationSpec {
  rig: AnimationRigType
  variant?: string
  tempoLabel: string
  cycleSec?: number
  isIsometric?: boolean
  focusZone: MuscleId
}

/**
 * Complete biomechanical animation spec map for all 62 built-in exercises.
 */
export const EXERCISE_ANIMATION_MAP: Record<string, ExerciseAnimationSpec> = {
  // ==================== 胸部 (10) ====================
  barbell_bench_press: { rig: 'bench_press', variant: 'flat_barbell', tempoLabel: '下放 2s · 推起 1s', focusZone: 'chest' },
  incline_dumbbell_press: { rig: 'bench_press', variant: 'incline_dumbbell', tempoLabel: '30° 上斜 · 慢下快推', focusZone: 'chest' },
  incline_barbell_press: { rig: 'bench_press', variant: 'incline_barbell', tempoLabel: '30° 上斜 · 杠铃控制', focusZone: 'chest' },
  dumbbell_bench_press: { rig: 'bench_press', variant: 'flat_dumbbell', tempoLabel: '哑铃弧线推起', focusZone: 'chest' },
  smith_incline_press: { rig: 'bench_press', variant: 'incline_smith', tempoLabel: '史密斯轨道上斜推', focusZone: 'chest' },
  pec_deck_fly: { rig: 'chest_fly', variant: 'machine', tempoLabel: '顶峰夹胸停顿 1s', focusZone: 'chest' },
  cable_fly: { rig: 'chest_fly', variant: 'cable', tempoLabel: '绳索弧线夹胸', focusZone: 'chest' },
  machine_chest_press: { rig: 'machine_press', variant: 'chest', tempoLabel: '坐姿前推 · 肩胛贴垫', focusZone: 'chest' },
  chest_dips: { rig: 'dips', variant: 'chest', tempoLabel: '躯干前倾 30°', focusZone: 'chest' },
  push_up: { rig: 'pushup', variant: 'standard', tempoLabel: '核心锁直 · 触地推起', focusZone: 'chest' },

  // ==================== 背部 (12) ====================
  pull_up: { rig: 'pullup', variant: 'wide', tempoLabel: '沉肩启动 · 下巴过杆', focusZone: 'back_lats' },
  lat_pulldown: { rig: 'lat_pulldown', variant: 'wide', tempoLabel: '下拉至锁骨 · 慢放', focusZone: 'back_lats' },
  neutral_lat_pulldown: { rig: 'lat_pulldown', variant: 'close', tempoLabel: '窄距贴身下拉', focusZone: 'back_lats' },
  barbell_row: { rig: 'bent_row', variant: 'barbell', tempoLabel: '45° 俯身 · 拉向肚脐', focusZone: 'back_upper' },
  single_arm_db_row: { rig: 'bent_row', variant: 'single_db', tempoLabel: '单臂俯身拉向髋侧', focusZone: 'back_lats' },
  t_bar_row: { rig: 'bent_row', variant: 'tbar', tempoLabel: 'T杠拉向中腹 · 夹背', focusZone: 'back_upper' },
  seated_cable_row: { rig: 'seated_row', variant: 'cable', tempoLabel: '坐姿水平后拉', focusZone: 'back_upper' },
  chest_supported_row: { rig: 'seated_row', variant: 'supported', tempoLabel: '胸垫支撑 · 专注夹背', focusZone: 'back_upper' },
  straight_arm_pulldown: { rig: 'straight_arm_pulldown', variant: 'cable', tempoLabel: '微屈肘直臂下压', focusZone: 'back_lats' },
  conventional_deadlift: { rig: 'deadlift', variant: 'conventional', tempoLabel: '贴胫蹬地 · 脊柱中立', focusZone: 'back_upper' },
  barbell_shrug: { rig: 'shrug', variant: 'dumbbell', tempoLabel: '垂直耸肩 · 顶峰停顿', focusZone: 'back_upper' },
  back_extension: { rig: 'back_extension', variant: 'roman', tempoLabel: '屈髋俯身 · 臀背发力', focusZone: 'glutes' },

  // ==================== 肩部 (9) ====================
  overhead_barbell_press: { rig: 'overhead_press', variant: 'standing_barbell', tempoLabel: '垂直过顶推举', focusZone: 'shoulders_front' },
  seated_db_shoulder_press: { rig: 'overhead_press', variant: 'seated_db', tempoLabel: '坐姿哑铃上推', focusZone: 'shoulders_front' },
  arnold_press: { rig: 'overhead_press', variant: 'arnold', tempoLabel: '旋腕平滑推举', focusZone: 'shoulders_front' },
  dumbbell_lateral_raise: { rig: 'lateral_raise', variant: 'dumbbell', tempoLabel: '向斜前 20° 侧平举', focusZone: 'shoulders_side' },
  cable_lateral_raise: { rig: 'lateral_raise', variant: 'cable', tempoLabel: '绳索恒定张力侧举', focusZone: 'shoulders_side' },
  machine_lateral_raise: { rig: 'lateral_raise', variant: 'machine', tempoLabel: '器械肘垫侧平举', focusZone: 'shoulders_side' },
  face_pull: { rig: 'rear_delt_pull', variant: 'face_pull', tempoLabel: '拉向眉心 · 肩外旋', focusZone: 'shoulders_rear' },
  reverse_pec_deck: { rig: 'rear_delt_pull', variant: 'reverse_fly', tempoLabel: '向后划弧展肩', focusZone: 'shoulders_rear' },
  bent_over_rear_delt_fly: { rig: 'rear_delt_pull', variant: 'bent_db', tempoLabel: '俯身轻重量飞鸟', focusZone: 'shoulders_rear' },

  // ==================== 手臂 (11) ====================
  barbell_curl: { rig: 'biceps_curl', variant: 'barbell', tempoLabel: '大臂贴身 · 慢放 2s', focusZone: 'biceps' },
  dumbbell_curl: { rig: 'biceps_curl', variant: 'dumbbell', tempoLabel: '交替弯举旋后', focusZone: 'biceps' },
  hammer_curl: { rig: 'biceps_curl', variant: 'hammer', tempoLabel: '对握锤式弯举', focusZone: 'biceps' },
  incline_dumbbell_curl: { rig: 'biceps_curl', variant: 'incline', tempoLabel: '45° 上斜长头拉伸', focusZone: 'biceps' },
  preacher_curl: { rig: 'biceps_curl', variant: 'preacher', tempoLabel: '牧师凳锁臂弯举', focusZone: 'biceps' },
  cable_biceps_curl: { rig: 'biceps_curl', variant: 'cable', tempoLabel: '绳索持续张力弯举', focusZone: 'biceps' },
  cable_triceps_pushdown: { rig: 'triceps_pushdown', variant: 'cable', tempoLabel: '大臂夹紧 · 伸肘下压', focusZone: 'triceps' },
  overhead_cable_extension: { rig: 'triceps_overhead', variant: 'cable', tempoLabel: '过顶长头充分拉伸', focusZone: 'triceps' },
  skull_crusher: { rig: 'skull_crusher', variant: 'ezbar', tempoLabel: '仰卧屈肘至额后', focusZone: 'triceps' },
  close_grip_bench_press: { rig: 'bench_press', variant: 'close_grip', tempoLabel: '窄距贴肋推起', focusZone: 'triceps' },
  triceps_dips: { rig: 'dips', variant: 'triceps', tempoLabel: '躯干直立 · 肘向后', focusZone: 'triceps' },

  // ==================== 腿臀 (14) ====================
  barbell_squat: { rig: 'squat', variant: 'back', tempoLabel: '膝沿脚尖 · 蹲至平行', focusZone: 'quads' },
  front_squat: { rig: 'squat', variant: 'front', tempoLabel: '高肘直立 · 颈前深蹲', focusZone: 'quads' },
  smith_squat: { rig: 'squat', variant: 'smith', tempoLabel: '史密斯轨道深蹲', focusZone: 'quads' },
  hack_squat: { rig: 'squat', variant: 'hack', tempoLabel: '45° 靠背哈克深蹲', focusZone: 'quads' },
  leg_press: { rig: 'leg_press', variant: 'sled', tempoLabel: '慢放贴垫 · 蹬起不锁膝', focusZone: 'quads' },
  bulgarian_split_squat: { rig: 'split_squat', variant: 'bulgarian', tempoLabel: '后脚垫高 · 单腿下蹲', focusZone: 'quads' },
  walking_lunge: { rig: 'split_squat', variant: 'lunge', tempoLabel: '前后分腿弓步下蹲', focusZone: 'glutes' },
  leg_extension: { rig: 'leg_extension', variant: 'machine', tempoLabel: '顶端伸直停顿 1s', focusZone: 'quads' },
  romanian_deadlift: { rig: 'deadlift', variant: 'rdl', tempoLabel: '屈髋后推 · 拉伸腘绳', focusZone: 'hamstrings' },
  seated_leg_curl: { rig: 'leg_curl_seated', variant: 'seated', tempoLabel: '坐姿向下勾腿', focusZone: 'hamstrings' },
  lying_leg_curl: { rig: 'leg_curl_lying', variant: 'lying', tempoLabel: '俯卧勾向臀部', focusZone: 'hamstrings' },
  barbell_hip_thrust: { rig: 'hip_thrust', variant: 'barbell', tempoLabel: '顶端夹臀骨盆后倾', focusZone: 'glutes' },
  standing_calf_raise: { rig: 'calf_raise', variant: 'standing', tempoLabel: '底端停顿 · 踮到最高', focusZone: 'calves' },
  seated_calf_raise: { rig: 'calf_raise', variant: 'seated', tempoLabel: '坐姿慢速全程提踵', focusZone: 'calves' },

  // ==================== 核心 (6) ====================
  hanging_leg_raise: { rig: 'hanging_leg_raise', variant: 'bar', tempoLabel: '向上卷起骨盆', focusZone: 'core' },
  cable_crunch: { rig: 'cable_crunch', variant: 'kneeling', tempoLabel: '固定髋部 · 卷曲胸椎', focusZone: 'core' },
  ab_wheel_rollout: { rig: 'ab_wheel', variant: 'kneeling', tempoLabel: '含胸收腹 · 稳控推拉', focusZone: 'core' },
  plank: { rig: 'plank', variant: 'forearm', tempoLabel: '等长静力 · 全身成线', isIsometric: true, focusZone: 'core' },
  russian_twist: { rig: 'russian_twist', variant: 'weighted', tempoLabel: '胸椎左右交替扭转', focusZone: 'core' },
  reverse_crunch: { rig: 'reverse_crunch', variant: 'floor', tempoLabel: '卷起下腹离开垫面', focusZone: 'core' },
}

/** Resolves animation spec for any built-in OR custom exercise */
export function getExerciseAnimationSpec(exercise: Exercise): ExerciseAnimationSpec {
  const mapped = EXERCISE_ANIMATION_MAP[exercise.id]
  if (mapped) return mapped

  // Smart biomechanical fallback for user-created custom exercises
  const m = exercise.primaryMuscle
  if (m === 'chest') {
    return {
      rig: exercise.equipment === 'bodyweight' ? 'pushup' : exercise.equipment === 'cable' ? 'chest_fly' : 'bench_press',
      variant: exercise.equipment === 'dumbbell' ? 'flat_dumbbell' : 'flat_barbell',
      tempoLabel: '控制离心 · 顶峰发力',
      focusZone: m,
    }
  }
  if (m === 'back_lats') {
    return {
      rig: exercise.equipment === 'bodyweight' ? 'pullup' : 'lat_pulldown',
      variant: 'wide',
      tempoLabel: '沉肩发力 · 背阔收缩',
      focusZone: m,
    }
  }
  if (m === 'back_upper') {
    return {
      rig: exercise.equipment === 'cable' || exercise.equipment === 'machine' ? 'seated_row' : 'bent_row',
      variant: 'barbell',
      tempoLabel: '夹紧肩胛 · 控制回放',
      focusZone: m,
    }
  }
  if (m === 'shoulders_front') return { rig: 'overhead_press', variant: 'seated_db', tempoLabel: '垂直推举 · 核心收紧', focusZone: m }
  if (m === 'shoulders_side') return { rig: 'lateral_raise', variant: exercise.equipment === 'cable' ? 'cable' : 'dumbbell', tempoLabel: '沉肩侧平举', focusZone: m }
  if (m === 'shoulders_rear') return { rig: 'rear_delt_pull', variant: 'face_pull', tempoLabel: '轻重量精准刺激后束', focusZone: m }
  if (m === 'biceps') return { rig: 'biceps_curl', variant: exercise.equipment === 'barbell' ? 'barbell' : 'dumbbell', tempoLabel: '大臂贴身 · 慢放离心', focusZone: m }
  if (m === 'triceps') return { rig: exercise.equipment === 'cable' ? 'triceps_pushdown' : 'skull_crusher', variant: 'cable', tempoLabel: '锁定上臂 · 伸肘发力', focusZone: m }
  if (m === 'quads') return { rig: exercise.equipment === 'machine' ? 'leg_press' : 'squat', variant: 'back', tempoLabel: '稳控下蹲 · 发力起身', focusZone: m }
  if (m === 'hamstrings') return { rig: exercise.equipment === 'machine' ? 'leg_curl_seated' : 'deadlift', variant: 'rdl', tempoLabel: '充分拉伸腘绳肌', focusZone: m }
  if (m === 'glutes') return { rig: 'hip_thrust', variant: 'barbell', tempoLabel: '顶端夹紧臀大肌', focusZone: m }
  if (m === 'calves') return { rig: 'calf_raise', variant: 'standing', tempoLabel: '底端拉伸 · 全程提踵', focusZone: m }
  return { rig: 'reverse_crunch', variant: 'floor', tempoLabel: '卷曲骨盆 · 感受核心', focusZone: 'core' }
}
