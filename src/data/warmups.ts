import type { Exercise, MuscleId } from '../types/fitness'
import type { CycleStatus } from '../utils/cycle'

export type WarmupCategory =
  | 'push_chest'
  | 'pull_back'
  | 'shoulder_mobility'
  | 'lower_body'
  | 'core_general'

export type WarmupMotionKind =
  | 'shoulder_pass'
  | 'external_rot'
  | 'scap_pushup'
  | 'thoracic_open'
  | 'band_pull_apart'
  | 'scap_hang'
  | 'cat_cow'
  | 'lat_stretch'
  | 'arm_circle'
  | 'wall_slide'
  | 'ytwl'
  | 'wrist_prep'
  | 'world_stretch'
  | 'squat_pry'
  | 'glute_bridge'
  | 'ankle_rock'
  | 'dead_bug'
  | 'hip_9090'

export interface WarmupDrill {
  id: string
  name: string
  enName: string
  category: WarmupCategory
  categoryLabel: string
  phase: 'mobility' | 'activation'
  focusArea: string
  targetMuscles: MuscleId[]
  prescription: string
  durationSec: number
  equipment: string
  motion: WarmupMotionKind
  cues: string[]
}

export const WARMUP_CATEGORIES: { id: WarmupCategory; name: string }[] = [
  { id: 'push_chest', name: '胸/推' },
  { id: 'pull_back', name: '背/拉' },
  { id: 'shoulder_mobility', name: '护肩/胸椎' },
  { id: 'lower_body', name: '下肢/髋踝' },
  { id: 'core_general', name: '全身/核心' },
]

export const WARMUP_DRILLS: WarmupDrill[] = [
  // ==================== 胸 / 推 ====================
  {
    id: 'wu_band_pass_through',
    name: '弹力带绕肩开胸',
    enName: 'Band Shoulder Pass-Through',
    category: 'push_chest',
    categoryLabel: '胸/推热身',
    phase: 'mobility',
    focusArea: '开胸肩 · 降圆肩压力',
    targetMuscles: ['chest', 'shoulders_front'],
    prescription: '2 组 × 12 次',
    durationSec: 45,
    equipment: '弹力带/木杆',
    motion: 'shoulder_pass',
    cues: [
      '双手宽握弹力带，全程保持手肘微伸直、核心收紧不塌腰',
      '缓慢从身前举过头顶绕至身后，在肩前束和胸口微微有拉伸感处停顿 1 秒',
      '如感觉过紧可适当加宽握距，切忌耸肩借力硬掰',
    ],
  },
  {
    id: 'wu_band_ext_rotation',
    name: '弹力带肩外旋（护肩袖）',
    enName: 'Band External Rotation',
    category: 'push_chest',
    categoryLabel: '胸/推热身',
    phase: 'activation',
    focusArea: '肩袖肌群 · 防肩峰夹挤',
    targetMuscles: ['shoulders_rear', 'shoulders_side'],
    prescription: '每侧 15 次',
    durationSec: 45,
    equipment: '弹力带/绳索',
    motion: 'external_rot',
    cues: [
      '上臂紧贴身体侧面，肘关节屈曲呈 90°，可夹一条毛巾防外展',
      '以大臂为轴将前臂平稳向外打开，感受肩后侧深层微微发热',
      '还原时慢速控制 2 秒，大重量卧推和推举前必做护肩动作',
    ],
  },
  {
    id: 'wu_thoracic_open_book',
    name: '侧卧胸椎开合',
    enName: 'Side-Lying Thoracic Open Book',
    category: 'push_chest',
    categoryLabel: '胸/推热身',
    phase: 'mobility',
    focusArea: '胸椎旋转 · 助卧推起桥',
    targetMuscles: ['chest', 'back_upper'],
    prescription: '每侧 8 次',
    durationSec: 45,
    equipment: '徒手',
    motion: 'thoracic_open',
    cues: [
      '侧卧屈膝 90°，上方膝盖轻压地面或泡沫轴锁定骨盆不动',
      '上方手臂随呼气向对侧缓缓打开画弧，视线跟着指尖转动胸椎',
      '贴近地面停顿 2 秒深吸气，释放胸大肌与上背僵硬',
    ],
  },
  {
    id: 'wu_scapular_pushup',
    name: '肩胛骨俯卧撑',
    enName: 'Scapular Push-Up',
    category: 'push_chest',
    categoryLabel: '胸/推热身',
    phase: 'activation',
    focusArea: '前锯肌 · 肩胛稳定',
    targetMuscles: ['chest', 'shoulders_front', 'core'],
    prescription: '2 组 × 12 次',
    durationSec: 40,
    equipment: '徒手',
    motion: 'scap_pushup',
    cues: [
      '平板撑或跪姿撑地，全程保持手肘锁直不弯曲、躯干成直线',
      '先让胸口自然下沉使两侧肩胛骨向脊柱夹拢，再用力推地撑起上背',
      '动作幅度虽小但能迅速激活前锯肌，让推胸轨迹更稳定',
    ],
  },

  // ==================== 背 / 拉 ====================
  {
    id: 'wu_band_pull_apart',
    name: '弹力带高位拉背（面拉激活）',
    enName: 'Band High Face Pull',
    category: 'pull_back',
    categoryLabel: '背/拉热身',
    phase: 'activation',
    focusArea: '菱形肌/后束 · 找夹背感',
    targetMuscles: ['back_upper', 'shoulders_rear'],
    prescription: '2 组 × 15 次',
    durationSec: 45,
    equipment: '弹力带',
    motion: 'band_pull_apart',
    cues: [
      '弹力带固定在胸肩高度，双手握稳后退拉直，沉肩挺胸收紧核心',
      '呼气向面部两侧水平拉回并顺势微外旋，主动挤压中背肩胛骨与肩后束',
      '顶峰停顿 1 秒慢放还原，避免耸肩或用腰椎过度反弓借力',
    ],
  },
  {
    id: 'wu_scapular_pull_hang',
    name: '悬垂肩胛下沉激活',
    enName: 'Scapular Pull-Up Hang',
    category: 'pull_back',
    categoryLabel: '背/拉热身',
    phase: 'activation',
    focusArea: '下斜方/背阔 · 沉肩启动',
    targetMuscles: ['back_lats', 'back_upper'],
    prescription: '2 组 × 10 次',
    durationSec: 40,
    equipment: '单杠/高位下拉',
    motion: 'scap_hang',
    cues: [
      '双手宽握单杠（或坐姿轻重量高位下拉）自然悬垂，双臂全程伸直',
      '不弯手肘，仅靠肩胛骨用力向斜下方压沉，让身体微微上抬 5~8 厘米',
      '帮神经建立「先沉肩、再拉背」的正确发力顺序，告别练背手臂酸',
    ],
  },
  {
    id: 'wu_cat_cow_thoracic',
    name: '四足猫牛式脊柱润滑',
    enName: 'Quadruped Cat-Cow Flow',
    category: 'pull_back',
    categoryLabel: '背/拉热身',
    phase: 'mobility',
    focusArea: '全脊柱 · 缓解久坐僵硬',
    targetMuscles: ['back_upper', 'core'],
    prescription: '慢速 12 次',
    durationSec: 45,
    equipment: '徒手',
    motion: 'cat_cow',
    cues: [
      '四足跪姿，手腕在肩正下方、膝盖在髋正下方，均匀分配重心',
      '吸气沉腹抬头展胸（牛式），呼气拱背低头推开肩胛（猫式）',
      '重点带动上胸椎逐节活动，为划船和下拉创造流畅发力空间',
    ],
  },
  {
    id: 'wu_lat_wall_stretch',
    name: '动态背阔肌伸展',
    enName: 'Dynamic Lat Stretch',
    category: 'pull_back',
    categoryLabel: '背/拉热身',
    phase: 'mobility',
    focusArea: '背阔肌 · 打开过顶行程',
    targetMuscles: ['back_lats', 'triceps'],
    prescription: '每侧 20 秒',
    durationSec: 40,
    equipment: '龙门架/墙面',
    motion: 'lat_stretch',
    cues: [
      '单手抓稳柱子或扶墙高于头顶，臀部向后坐并微向对侧顶髋',
      '随呼吸轻微前后摆动，感受腋下至侧腰整条背阔肌被拉长',
      '动态微弹保持张力，切忌在练前做超过 60 秒的过度静态死拉',
    ],
  },

  // ==================== 护肩 / 胸椎 ====================
  {
    id: 'wu_arm_circles',
    name: '渐进绕肩润滑关节',
    enName: 'Progressive Arm Circles',
    category: 'shoulder_mobility',
    categoryLabel: '护肩热身',
    phase: 'mobility',
    focusArea: '盂肱关节 · 滑液预热',
    targetMuscles: ['shoulders_front', 'shoulders_side', 'shoulders_rear'],
    prescription: '正反各 15 圈',
    durationSec: 40,
    equipment: '徒手',
    motion: 'arm_circle',
    cues: [
      '自然站立收腹，双臂侧平举从小圈逐渐放大至最大可控幅度',
      '前绕 15 圈后切反绕 15 圈，全程节奏均匀、不甩肩',
      '迅速提升肩关节囊温度，减少刚上重量时的关节弹响与涩感',
    ],
  },
  {
    id: 'wu_wall_slides',
    name: '仰卧过顶肩屈滑行',
    enName: 'Supine Overhead Shoulder Flexion',
    category: 'shoulder_mobility',
    categoryLabel: '护肩热身',
    phase: 'activation',
    focusArea: '肩胛上回旋 · 推举顺畅',
    targetMuscles: ['shoulders_side', 'shoulders_rear', 'back_upper'],
    prescription: '2 组 × 10 次',
    durationSec: 45,
    equipment: '徒手',
    motion: 'wall_slide',
    cues: [
      '仰卧屈膝脚掌踩实，下背部与肋骨全程轻贴地面不反弓顶腰',
      '双臂伸直缓慢向头顶后方落向地面，在大臂贴耳处停顿 1 秒感受胸肩舒展',
      '过顶推举前必练，能直观激活肩胛上回旋并显著降低肩峰夹挤风险',
    ],
  },
  {
    id: 'wu_ytwl_activation',
    name: '俯卧 Y-T 肩胛激活',
    enName: 'Prone Y-T Raises',
    category: 'shoulder_mobility',
    categoryLabel: '护肩热身',
    phase: 'activation',
    focusArea: '后束与下斜方 · 三维稳定',
    targetMuscles: ['shoulders_rear', 'back_upper', 'shoulders_side'],
    prescription: '每姿势 10 次',
    durationSec: 45,
    equipment: '徒手',
    motion: 'ytwl',
    cues: [
      '俯卧于垫上额头轻贴，双手大拇指朝上（外旋位），避免耸肩',
      '交替做出 Y 字（斜前上抬）与 T 字（侧平展），顶峰停顿 1 秒挤压肩胛',
      '徒手即可充分激活中下斜方与三角肌后束，让肩部推举更稳固',
    ],
  },
  {
    id: 'wu_wrist_elbow_prep',
    name: '坐姿手腕屈肌动态伸展',
    enName: 'Seated Wrist Flexor Stretch',
    category: 'shoulder_mobility',
    categoryLabel: '关节预热',
    phase: 'mobility',
    focusArea: '腕肘关节 · 防折腕不适',
    targetMuscles: ['biceps', 'triceps'],
    prescription: '每侧 20 秒',
    durationSec: 40,
    equipment: '徒手',
    motion: 'wrist_prep',
    cues: [
      '坐姿伸直一侧手臂掌心向前，另一手轻拉手指缓慢向身体方向牵伸',
      '感受前臂内侧与手腕温和拉伸感，左右交替并配合轻柔绕腕润滑',
      '大重量杠铃卧推、臂屈伸及直杆弯举前能明显减少手腕折腕酸痛',
    ],
  },

  // ==================== 下肢 / 髋踝 ====================
  {
    id: 'wu_worlds_greatest_stretch',
    name: '世界最伟大拉伸',
    enName: "World's Greatest Stretch",
    category: 'lower_body',
    categoryLabel: '下肢/全身热身',
    phase: 'mobility',
    focusArea: '髋/腘/胸椎 · 一招全开',
    targetMuscles: ['quads', 'hamstrings', 'glutes', 'back_upper'],
    prescription: '每侧 5 次',
    durationSec: 60,
    equipment: '徒手',
    motion: 'world_stretch',
    cues: [
      '大跨步弓箭步双手撑地，后腿尽量伸直感受髋屈肌延展',
      '同侧手肘下沉贴近前脚踝，随后向天花板旋转打开胸椎并看手',
      '最后臀部后移伸直前腿微拉腘绳肌，一次激活全身动力链',
    ],
  },
  {
    id: 'wu_ankle_dorsiflexion',
    name: '跪姿弓步踝背屈推膝',
    enName: 'Half-Kneeling Ankle Mobility',
    category: 'lower_body',
    categoryLabel: '下肢热身',
    phase: 'mobility',
    focusArea: '踝关节灵活 · 深蹲稳重心',
    targetMuscles: ['calves', 'quads'],
    prescription: '每侧 12 次',
    durationSec: 40,
    equipment: '徒手',
    motion: 'ankle_rock',
    cues: [
      '单膝跪地前脚全脚掌紧贴地面，确保前脚跟全程不抬离地面',
      '重心前压让膝盖顺着第二、三脚趾方向向前超过脚尖，停顿 1 秒还原',
      '能直接改善深蹲底部脚跟浮起或屁股眨眼问题',
    ],
  },
  {
    id: 'wu_deep_squat_pry',
    name: '徒手深蹲撑髋松解',
    enName: 'Deep Squat Hip Pry',
    category: 'lower_body',
    categoryLabel: '下肢热身',
    phase: 'mobility',
    focusArea: '髋外展 · 打开下蹲深度',
    targetMuscles: ['quads', 'glutes', 'hamstrings'],
    prescription: '动态 45 秒',
    durationSec: 45,
    equipment: '徒手',
    motion: 'squat_pry',
    cues: [
      '双脚略宽于肩蹲至舒适底部，双手合十用手肘轻轻向外顶开双膝',
      '左右轻微转移重心，保持胸口微挺、脚掌三点贴地抓稳',
      '为负重深蹲、腿举预演标准下蹲姿势与重心轨迹',
    ],
  },
  {
    id: 'wu_glute_bridge_act',
    name: '臀桥髋伸激活',
    enName: 'Glute Bridge Activation',
    category: 'lower_body',
    categoryLabel: '下肢激活',
    phase: 'activation',
    focusArea: '臀大肌募集 · 护腰防代偿',
    targetMuscles: ['glutes', 'hamstrings', 'core'],
    prescription: '2 组 × 12 次',
    durationSec: 45,
    equipment: '徒手',
    motion: 'glute_bridge',
    cues: [
      '仰卧屈膝双脚脚跟踩实，微收骨盆后倾，避免靠挺腰顶起',
      '发力夹紧臀部向上顶髋至肩-髋-膝成一条直线，顶峰停顿 2 秒',
      '唤醒久坐休眠的臀大肌，让深蹲与硬拉发力更顺、下背更轻松',
    ],
  },

  // ==================== 全身 / 核心 ====================
  {
    id: 'wu_dead_bug',
    name: '死虫式核心预激活',
    enName: 'Dead Bug Core Bracing',
    category: 'core_general',
    categoryLabel: '核心激活',
    phase: 'activation',
    focusArea: '腹内压 · 大重量护腰',
    targetMuscles: ['core'],
    prescription: '每侧 8 次',
    durationSec: 45,
    equipment: '徒手',
    motion: 'dead_bug',
    cues: [
      '仰卧屈髋屈膝 90°，双手垂直举高，下背部始终轻贴地面不留空隙',
      '呼气同时缓慢伸展对侧手与腿，全程保持肋骨下压、骨盆纹丝不动',
      '练前激活深层核心刚性，是硬拉、深蹲和站姿推举的天然护腰带',
    ],
  },
  {
    id: 'wu_hip_9090',
    name: '坐姿 90/90 髋关节内外旋',
    enName: 'Seated 90/90 Hip Switches',
    category: 'core_general',
    categoryLabel: '髋部灵活',
    phase: 'mobility',
    focusArea: '髋内外旋 · 释松骨盆',
    targetMuscles: ['glutes', 'hamstrings', 'core'],
    prescription: '左右交替 10 次',
    durationSec: 45,
    equipment: '徒手',
    motion: 'hip_9090',
    cues: [
      '坐姿双腿均屈膝约 90° 倒向一侧，双手可轻撑身后保持脊柱立直',
      '保持脚跟位置大致不动，缓慢平稳将双膝翻转切换至另一侧',
      '非常解乏的髋部润滑动作，上班久坐后去铁馆前做 1 分钟极舒适',
    ],
  },
]

export const WARMUP_MAP = new Map<string, WarmupDrill>(WARMUP_DRILLS.map((d) => [d.id, d]))

export interface WarmupPlanMatch {
  title: string
  subtitle: string
  drills: WarmupDrill[]
  totalMinutes: number
}

/**
 * Selects a tailored 4-drill pre-workout warm-up sequence matching the session's target muscles
 * (or today's cycle slot if the workout has no exercises yet).
 */
export function buildWarmupRoutineForExercises(
  exerciseIds: string[],
  exerciseMap: Map<string, Exercise>,
  cycleStatus?: CycleStatus,
): WarmupPlanMatch {
  const counts: Record<'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'core', number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    legs: 0,
    arms: 0,
    core: 0,
  }
  let hasBarbellPress = false

  for (const id of exerciseIds) {
    const ex = exerciseMap.get(id)
    if (!ex) continue
    if (ex.primaryMuscle === 'chest') counts.chest += 2
    else if (ex.primaryMuscle === 'back_lats' || ex.primaryMuscle === 'back_upper') counts.back += 2
    else if (
      ex.primaryMuscle === 'shoulders_front' ||
      ex.primaryMuscle === 'shoulders_side' ||
      ex.primaryMuscle === 'shoulders_rear'
    ) {
      counts.shoulders += 2
    } else if (
      ex.primaryMuscle === 'quads' ||
      ex.primaryMuscle === 'hamstrings' ||
      ex.primaryMuscle === 'glutes' ||
      ex.primaryMuscle === 'calves'
    ) {
      counts.legs += 2
    } else if (ex.primaryMuscle === 'biceps' || ex.primaryMuscle === 'triceps') {
      counts.arms += 1
    } else if (ex.primaryMuscle === 'core') {
      counts.core += 1
    }

    if (
      ex.equipment === 'barbell' &&
      (ex.primaryMuscle === 'chest' || ex.primaryMuscle === 'shoulders_front')
    ) {
      hasBarbellPress = true
    }
  }

  let title = '上肢综合热身'
  let subtitle = '润滑肩肘关节并激活肩胛稳定，减少上重量卡顿'
  let ids: string[] = [
    'wu_arm_circles',
    'wu_band_pass_through',
    'wu_band_ext_rotation',
    'wu_band_pull_apart',
  ]

  const totalScore = Object.values(counts).reduce((a, b) => a + b, 0)

  if (totalScore === 0 && cycleStatus) {
    const label = cycleStatus.currentSlot.shortLabel
    if (label === '胸' || label === '推') {
      counts.chest = 6
    } else if (label === '背' || label === '拉') {
      counts.back = 6
    } else if (label === '肩') {
      counts.shoulders = 6
    } else if (label === '腿' || label === '下') {
      counts.legs = 6
    }
  }

  const isUpperAndLower = counts.legs >= 2 && counts.chest + counts.back + counts.shoulders >= 4
  const isPushAndPull = counts.chest >= 2 && counts.back >= 2

  if (isUpperAndLower) {
    title = '全身联动热身'
    subtitle = '快速打开髋部、胸椎与肩关节，预热核心腹内压'
    ids = ['wu_worlds_greatest_stretch', 'wu_band_pass_through', 'wu_deep_squat_pry', 'wu_dead_bug']
  } else if (counts.legs >= 2 && counts.legs >= counts.chest && counts.legs >= counts.back) {
    title = '下肢髋踝热身'
    subtitle = '改善踝背屈与髋灵活，唤醒臀大肌防止深蹲硬拉代偿'
    ids = [
      'wu_worlds_greatest_stretch',
      'wu_ankle_dorsiflexion',
      'wu_deep_squat_pry',
      'wu_glute_bridge_act',
    ]
  } else if (isPushAndPull) {
    title = '上肢推拉热身'
    subtitle = '兼顾开胸、肩袖外旋与肩胛夹背，适配综合上肢日'
    ids = ['wu_band_pass_through', 'wu_band_ext_rotation', 'wu_band_pull_apart', 'wu_cat_cow_thoracic']
  } else if (counts.chest >= 2 && counts.chest >= counts.shoulders) {
    title = '胸日护肩热身'
    subtitle = '开胸伸展胸椎 + 唤醒肩袖与前锯肌，让卧推更稳不顶肩'
    ids = hasBarbellPress
      ? ['wu_band_pass_through', 'wu_band_ext_rotation', 'wu_thoracic_open_book', 'wu_scapular_pushup']
      : ['wu_arm_circles', 'wu_band_pass_through', 'wu_band_ext_rotation', 'wu_scapular_pushup']
  } else if (counts.back >= 2) {
    title = '背日肩胛热身'
    subtitle = '先松解胸椎再练沉肩夹背，避免拉背手臂抢发力'
    ids = ['wu_cat_cow_thoracic', 'wu_band_pull_apart', 'wu_scapular_pull_hang', 'wu_lat_wall_stretch']
  } else if (counts.shoulders >= 2) {
    title = '肩日立体热身'
    subtitle = '润滑盂肱关节 + 激活肩袖与上回旋，推举侧平举更顺滑'
    ids = ['wu_arm_circles', 'wu_band_ext_rotation', 'wu_wall_slides', 'wu_ytwl_activation']
  } else if (counts.arms >= 1 || counts.core >= 1) {
    title = '手臂核心热身'
    subtitle = '预热腕肘与深层核心，进入训练节奏更快'
    ids = ['wu_arm_circles', 'wu_wrist_elbow_prep', 'wu_cat_cow_thoracic', 'wu_dead_bug']
  }

  const drills = ids
    .map((id) => WARMUP_MAP.get(id))
    .filter((d): d is WarmupDrill => Boolean(d))
  const totalSec = drills.reduce((sum, d) => sum + d.durationSec, 0)
  return {
    title,
    subtitle,
    drills,
    totalMinutes: Math.max(2, Math.round(totalSec / 60)),
  }
}

/**
 * Generates 2 progressive light warm-up sets (~50% x 10, ~75% x 5) for the first working exercise.
 */
export function computeRampUpSets(
  ex: Exercise,
  workingWeight: number,
  unit: 'kg' | 'lb',
): { weight: number; reps: number }[] {
  if (ex.equipment === 'bodyweight' || workingWeight <= 0) {
    return [
      { weight: 0, reps: 8 },
      { weight: 0, reps: 6 },
    ]
  }
  const step = unit === 'kg' ? 2.5 : 5
  const roundToStep = (v: number) => Math.max(step, Math.round(v / step) * step)
  const barFloor = ex.equipment === 'barbell' ? (unit === 'kg' ? 20 : 45) : step

  const w1 = Math.min(workingWeight, Math.max(barFloor, roundToStep(workingWeight * 0.5)))
  let w2 = Math.min(workingWeight, Math.max(barFloor, roundToStep(workingWeight * 0.75)))
  if (w2 <= w1 && workingWeight > w1) {
    w2 = Math.min(workingWeight, roundToStep((w1 + workingWeight) / 2))
  }
  if (w1 >= workingWeight) {
    return [{ weight: Math.max(step, roundToStep(workingWeight * 0.65)), reps: 8 }]
  }
  return [
    { weight: w1, reps: 10 },
    { weight: w2, reps: 5 },
  ]
}
