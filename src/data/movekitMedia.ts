import type { Exercise, MuscleId } from '../types/fitness'
import type { WarmupDrill } from './warmups'

const BASE = 'https://previews.movekit.com/exercises'

export interface ExerciseVideoAsset {
  slug: string
  videoUrl: string
  posterUrl: string
}

/**
 * Verified MoveKit 3D MP4 preview slugs mapped 1:1 from `movekit-dev/exercise-database` (CC BY 4.0 metadata).
 * Note: `previews.movekit.com` MP4 streams are for local development & personal preview evaluation.
 */
export const MOVEKIT_SLUGS: Record<string, string> = {
  // 胸部
  barbell_bench_press: 'barbell-bench-press',
  incline_dumbbell_press: 'dumbbell-incline-bench-press',
  incline_barbell_press: 'barbell-incline-bench-press',
  dumbbell_bench_press: 'dumbbell-bench-press',
  smith_incline_press: 'smith-machine-incline-bench-press',
  pec_deck_fly: 'machine-pec-fly',
  cable_fly: 'cable-pec-fly',
  machine_chest_press: 'machine-chest-press',
  chest_dips: 'parralel-bar-dips',
  push_up: 'push-up',

  // 背部
  pull_up: 'pull-ups',
  lat_pulldown: 'lat-pulldown',
  neutral_lat_pulldown: 'neutral-grip-lat-pulldown',
  barbell_row: 'barbell-bent-over-row',
  single_arm_db_row: 'dumbbell-single-arm-row',
  t_bar_row: 'landmine-t-bar-rows',
  seated_cable_row: 'machine-seated-cable-row',
  chest_supported_row: 'chest-supported-t-bar-row',
  straight_arm_pulldown: 'straight-arm-lat-pulldown',
  conventional_deadlift: 'barbell-deadlift',
  barbell_shrug: 'barbell-shrug',
  back_extension: 'back-extension',

  // 肩部
  overhead_barbell_press: 'barbell-overhead-press',
  seated_db_shoulder_press: 'dumbbell-seated-overhead-press',
  arnold_press: 'arnold-press',
  dumbbell_lateral_raise: 'dumbbell-lateral-raise',
  cable_lateral_raise: 'cable-low-single-arm-lateral-raise',
  machine_lateral_raise: 'machine-lateral-raise',
  face_pull: 'machine-face-pulls',
  reverse_pec_deck: 'reverse-pec-deck',
  bent_over_rear_delt_fly: 'dumbbell-rear-delt-fly',

  // 手臂
  barbell_curl: 'barbell-curl',
  dumbbell_curl: 'dumbbell-curl',
  hammer_curl: 'dumbbell-hammer-curl',
  incline_dumbbell_curl: 'dumbbell-incline-curl',
  preacher_curl: 'machine-preacher-curl',
  cable_biceps_curl: 'cable-bar-curl',
  cable_triceps_pushdown: 'cable-rope-pushdown',
  overhead_cable_extension: 'cable-rope-overhead-tricep-extension',
  skull_crusher: 'ez-bar-skullcrusher',
  close_grip_bench_press: 'barbell-close-grip-bench-press',
  triceps_dips: 'machine-dips',

  // 腿臀
  barbell_squat: 'barbell-squat',
  front_squat: 'front-squat',
  smith_squat: 'smith-machine-squat',
  hack_squat: 'machine-hack-squat',
  leg_press: 'machine-leg-press',
  bulgarian_split_squat: 'dumbbell-bulgarian-split-squat',
  walking_lunge: 'dumbbell-walking-lunges',
  leg_extension: 'machine-leg-extension',
  romanian_deadlift: 'barbell-romanian-deadlift',
  seated_leg_curl: 'seated-leg-curl',
  lying_leg_curl: 'lying-leg-curl',
  barbell_hip_thrust: 'barbell-hip-thrust',
  standing_calf_raise: 'standing-calf-raise-machine',
  seated_calf_raise: 'seated-calf-raise',

  // 核心
  hanging_leg_raise: 'hanging-leg-raise',
  cable_crunch: 'kneeling-cable-crunch',
  ab_wheel_rollout: 'suspension-kneeling-rollout',
  plank: 'front-plank',
  russian_twist: 'dumbbell-russian-twist',
  reverse_crunch: 'reverse-crunch',
}

/** Fallback MoveKit 3D slugs by primary muscle for user-created custom exercises */
const MUSCLE_FALLBACK_SLUGS: Record<MuscleId, string> = {
  chest: 'barbell-bench-press',
  back_lats: 'lat-pulldown',
  back_upper: 'machine-seated-cable-row',
  shoulders_front: 'dumbbell-seated-overhead-press',
  shoulders_side: 'dumbbell-lateral-raise',
  shoulders_rear: 'machine-face-pulls',
  biceps: 'dumbbell-curl',
  triceps: 'cable-rope-pushdown',
  quads: 'barbell-squat',
  hamstrings: 'barbell-romanian-deadlift',
  glutes: 'barbell-hip-thrust',
  calves: 'standing-calf-raise-machine',
  core: 'kneeling-cable-crunch',
}

export function getMoveKitMedia(exercise: Exercise): ExerciseVideoAsset {
  const slug = MOVEKIT_SLUGS[exercise.id] ?? MUSCLE_FALLBACK_SLUGS[exercise.primaryMuscle]
  return {
    slug,
    videoUrl: `${BASE}/${slug}/video.mp4`,
    posterUrl: `${BASE}/${slug}/poster-thumb.webp`,
  }
}

/**
 * Verified MoveKit 3D MP4 preview slugs for all 18 pre-workout dynamic warm-up & mobility drills
 * (verified 1:1 against `movekit-dev/exercise-database`).
 */
export const WARMUP_MOVEKIT_SLUGS: Record<string, string> = {
  // 胸 / 推
  wu_band_pass_through: 'band-shoulder-dislocates',
  wu_band_ext_rotation: 'band-external-rotation',
  wu_thoracic_open_book: 'open-book-rotations',
  wu_scapular_pushup: 'push-up-plus',

  // 背 / 拉
  wu_band_pull_apart: 'band-high-face-pull',
  wu_scapular_pull_hang: 'scapular-pull-up',
  wu_cat_cow_thoracic: 'cat-camel',
  wu_lat_wall_stretch: 'standing-wall-shoulder-opening-stretch',

  // 护肩 / 胸椎
  wu_arm_circles: 'arm-circles-front-back',
  wu_wall_slides: 'supine-overhead-shoulder-flexion-test',
  wu_ytwl_activation: 'prone-y-t-raises',
  wu_wrist_elbow_prep: 'seated-wrist-flexor-stretch',

  // 下肢 / 髋踝
  wu_worlds_greatest_stretch: 'worlds-greatest-stretch',
  wu_ankle_dorsiflexion: 'knee-to-wall-ankle-dorsiflexion-test',
  wu_deep_squat_pry: 'prying-goblet-squat',
  wu_glute_bridge_act: 'glute-bridge',

  // 全身 / 核心
  wu_dead_bug: 'dead-bug',
  wu_hip_9090: '90-90-hip-switches',
}

export function getWarmupMoveKitMedia(drill: WarmupDrill): ExerciseVideoAsset {
  const slug = WARMUP_MOVEKIT_SLUGS[drill.id] ?? 'arm-circles-front-back'
  return {
    slug,
    videoUrl: `${BASE}/${slug}/video.mp4`,
    posterUrl: `${BASE}/${slug}/poster-thumb.webp`,
  }
}
