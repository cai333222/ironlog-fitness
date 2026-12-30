import type { EquipmentType, MuscleId, MuscleInfo, MuscleRegionId } from '../types/fitness'

export const MUSCLE_REGIONS: { id: MuscleRegionId; name: string; color: string }[] = [
  { id: 'chest', name: '胸部', color: '#18181B' },
  { id: 'back', name: '背部', color: '#27272A' },
  { id: 'shoulders', name: '肩部', color: '#3F3F46' },
  { id: 'arms', name: '手臂', color: '#52525B' },
  { id: 'legs', name: '腿臀', color: '#18181B' },
  { id: 'core', name: '核心', color: '#3F3F46' },
]

export const MUSCLES: Record<MuscleId, MuscleInfo> = {
  chest: {
    id: 'chest',
    name: '胸大肌',
    shortName: '胸',
    region: 'chest',
    regionName: '胸部',
    weeklyMin: 10,
    weeklyMax: 20,
    recoveryHours: 60,
    isMajor: true,
  },
  back_lats: {
    id: 'back_lats',
    name: '背阔肌',
    shortName: '背阔',
    region: 'back',
    regionName: '背部',
    weeklyMin: 10,
    weeklyMax: 20,
    recoveryHours: 60,
    isMajor: true,
  },
  back_upper: {
    id: 'back_upper',
    name: '上背/斜方',
    shortName: '上背',
    region: 'back',
    regionName: '背部',
    weeklyMin: 8,
    weeklyMax: 16,
    recoveryHours: 48,
    isMajor: true,
  },
  shoulders_front: {
    id: 'shoulders_front',
    name: '三角肌前束',
    shortName: '前束',
    region: 'shoulders',
    regionName: '肩部',
    weeklyMin: 6,
    weeklyMax: 14,
    recoveryHours: 48,
    isMajor: false,
  },
  shoulders_side: {
    id: 'shoulders_side',
    name: '三角肌中束',
    shortName: '中束',
    region: 'shoulders',
    regionName: '肩部',
    weeklyMin: 8,
    weeklyMax: 18,
    recoveryHours: 36,
    isMajor: false,
  },
  shoulders_rear: {
    id: 'shoulders_rear',
    name: '三角肌后束',
    shortName: '后束',
    region: 'shoulders',
    regionName: '肩部',
    weeklyMin: 6,
    weeklyMax: 16,
    recoveryHours: 36,
    isMajor: false,
  },
  biceps: {
    id: 'biceps',
    name: '肱二头肌',
    shortName: '二头',
    region: 'arms',
    regionName: '手臂',
    weeklyMin: 6,
    weeklyMax: 16,
    recoveryHours: 36,
    isMajor: false,
  },
  triceps: {
    id: 'triceps',
    name: '肱三头肌',
    shortName: '三头',
    region: 'arms',
    regionName: '手臂',
    weeklyMin: 6,
    weeklyMax: 16,
    recoveryHours: 36,
    isMajor: false,
  },
  quads: {
    id: 'quads',
    name: '股四头肌',
    shortName: '股四',
    region: 'legs',
    regionName: '腿臀',
    weeklyMin: 10,
    weeklyMax: 20,
    recoveryHours: 72,
    isMajor: true,
  },
  hamstrings: {
    id: 'hamstrings',
    name: '腘绳肌',
    shortName: '腘绳',
    region: 'legs',
    regionName: '腿臀',
    weeklyMin: 8,
    weeklyMax: 16,
    recoveryHours: 60,
    isMajor: true,
  },
  glutes: {
    id: 'glutes',
    name: '臀大肌',
    shortName: '臀部',
    region: 'legs',
    regionName: '腿臀',
    weeklyMin: 8,
    weeklyMax: 18,
    recoveryHours: 60,
    isMajor: true,
  },
  calves: {
    id: 'calves',
    name: '小腿肌群',
    shortName: '小腿',
    region: 'legs',
    regionName: '腿臀',
    weeklyMin: 6,
    weeklyMax: 14,
    recoveryHours: 36,
    isMajor: false,
  },
  core: {
    id: 'core',
    name: '核心/腹肌',
    shortName: '核心',
    region: 'core',
    regionName: '核心',
    weeklyMin: 6,
    weeklyMax: 16,
    recoveryHours: 36,
    isMajor: false,
  },
}

export const MUSCLE_LIST: MuscleInfo[] = Object.values(MUSCLES)

export const EQUIPMENT_LABELS: Record<EquipmentType, string> = {
  barbell: '杠铃',
  dumbbell: '哑铃',
  cable: '绳索',
  machine: '固定器械',
  bodyweight: '自重',
}

/**
 * Refined monochrome architectural intensity scale + single muted Swiss crimson accent for overload.
 * Adapts cleanly for light gallery & dark obsidian themes.
 */
export function getVolumeStatus(
  sets: number,
  muscle: MuscleInfo,
  periodDays: number,
  isLight = true,
) {
  const scale = Math.max(1, periodDays / 7)
  const minTarget = Math.round(muscle.weeklyMin * scale)
  const maxTarget = Math.round(muscle.weeklyMax * scale)

  if (sets === 0) {
    return {
      level: 'none' as const,
      label: '未训练',
      color: isLight ? '#71717A' : '#71717A',
      fill: isLight ? '#E4E4E7' : '#27272A',
      minTarget,
      maxTarget,
    }
  }
  if (sets < minTarget * 0.6) {
    return {
      level: 'low' as const,
      label: '起步中',
      color: isLight ? '#52525B' : '#A1A1AA',
      fill: isLight ? '#B4B4BD' : '#52525B',
      minTarget,
      maxTarget,
    }
  }
  if (sets < minTarget) {
    return {
      level: 'building' as const,
      label: '接近达标',
      color: isLight ? '#27272A' : '#D4D4D8',
      fill: isLight ? '#52525B' : '#A1A1AA',
      minTarget,
      maxTarget,
    }
  }
  if (sets <= maxTarget) {
    return {
      level: 'optimal' as const,
      label: '黄金区间',
      color: isLight ? '#111113' : '#FAFAFA',
      fill: isLight ? '#111113' : '#F4F4F5',
      minTarget,
      maxTarget,
    }
  }
  return {
    level: 'high' as const,
    label: '高负荷',
    color: '#C83E31',
    fill: '#C83E31',
    minTarget,
    maxTarget,
  }
}

export function getIronRank(totalWorkingSets: number) {
  const ranks = [
    { min: 0, level: 1, title: 'Rookie 萌新', nextAt: 25 },
    { min: 25, level: 2, title: 'Starter 进阶', nextAt: 60 },
    { min: 60, level: 3, title: 'Collector 铁馆玩家', nextAt: 120 },
    { min: 120, level: 4, title: 'Sculptor 塑形达人', nextAt: 220 },
    { min: 220, level: 5, title: 'Master 力量掌控', nextAt: 360 },
    { min: 360, level: 6, title: 'Titan 钢铁猛兽', nextAt: 550 },
    { min: 550, level: 7, title: 'Genesis 传奇', nextAt: 1000 },
  ]

  let current = ranks[0]
  for (const r of ranks) {
    if (totalWorkingSets >= r.min) current = r
  }
  const span = Math.max(1, current.nextAt - current.min)
  const progress = Math.min(100, Math.round(((totalWorkingSets - current.min) / span) * 100))
  return { ...current, progress, remaining: Math.max(0, current.nextAt - totalWorkingSets) }
}
