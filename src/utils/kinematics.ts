export interface Vec2 {
  x: number
  y: number
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

/**
 * Smooth biomechanics rep-cycle curve from elapsed seconds.
 * Returns:
 * - `p` in [0, 1]: 0 = start/stretched position, 1 = peak contraction/lockout
 * - `phase`: Chinese phase label for teaching feedback
 * - `tension` in [0, 1]: muscle contraction intensity for target highlight pulse
 */
export function computeRepCycle(
  elapsedSec: number,
  cycleSec = 3.2,
  isIsometric = false,
): { p: number; phase: string; tension: number } {
  if (isIsometric) {
    const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 2.4)
    return {
      p: 0.5 + 0.08 * Math.sin(elapsedSec * 2.4),
      phase: '核心持续收紧 · 保持呼吸',
      tension: 0.55 + 0.45 * wave,
    }
  }

  const u = ((elapsedSec % cycleSec) + cycleSec) % cycleSec
  const r = u / cycleSec

  // 0.00 -> 0.38: Concentric drive (0 -> 1)
  // 0.38 -> 0.50: Peak contraction hold (1)
  // 0.50 -> 0.90: Controlled eccentric lowering (1 -> 0)
  // 0.90 -> 1.00: Bottom stretch brief pause (0)
  if (r < 0.38) {
    const t = r / 0.38
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * t)
    return { p: eased, phase: '发力收缩', tension: 0.3 + 0.65 * eased }
  }
  if (r < 0.5) {
    return { p: 1, phase: '顶峰停顿 1s', tension: 1 }
  }
  if (r < 0.9) {
    const t = (r - 0.5) / 0.4
    const eased = 0.5 + 0.5 * Math.cos(Math.PI * t)
    return { p: eased, phase: '离心控制下放', tension: 0.25 + 0.55 * eased }
  }
  return { p: 0, phase: '底端充分拉伸', tension: 0.22 }
}

/**
 * Exact 2-link analytical Inverse Kinematics solver.
 * Given root joint A, target end-effector B, segment lengths L1 & L2,
 * and bend direction `bendSign` (+1 or -1), returns exact middle joint M (elbow or knee).
 */
export function solve2LinkIK(
  a: Vec2,
  b: Vec2,
  l1: number,
  l2: number,
  bendSign: 1 | -1 = 1,
): Vec2 {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const rawDist = Math.hypot(dx, dy)
  const maxReach = Math.max(0.01, l1 + l2 - 0.5)
  const minReach = Math.abs(l1 - l2) + 0.5
  const dist = clamp(rawDist, minReach, maxReach)

  const baseAngle = Math.atan2(dy, dx)
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)
  const angleA = Math.acos(cosA)
  const finalAngle = baseAngle + bendSign * angleA

  return {
    x: a.x + Math.cos(finalAngle) * l1,
    y: a.y + Math.sin(finalAngle) * l1,
  }
}

export function pointAlong(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}
