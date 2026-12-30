import React, { useEffect, useRef, useState } from 'react'
import { Play, Pause, Gauge } from 'lucide-react'
import type { Exercise } from '../types/fitness'
import { getExerciseAnimationSpec, type ExerciseAnimationSpec } from '../data/exerciseAnimations'
import { MUSCLES } from '../data/muscles'
import { computeRepCycle, lerp, lerpVec, pointAlong, solve2LinkIK, type Vec2 } from '../utils/kinematics'

interface ExerciseAnimationProps {
  exercise: Exercise
  isLight?: boolean
  compact?: boolean
}

interface Palette {
  fg: string
  backLimb: string
  equip: string
  equipLight: string
  pad: string
  floor: string
  accent: string
  headFill: string
}

export const ExerciseAnimation: React.FC<ExerciseAnimationProps> = ({
  exercise,
  isLight = true,
  compact = false,
}) => {
  const spec = getExerciseAnimationSpec(exercise)
  const [playing, setPlaying] = useState(true)
  const [slowMo, setSlowMo] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  const lastTickRef = useRef<number | null>(null)

  useEffect(() => {
    setElapsed(0)
    lastTickRef.current = null
  }, [exercise.id])

  useEffect(() => {
    if (!playing) {
      lastTickRef.current = null
      return
    }
    let rafId = 0
    const step = (now: number) => {
      if (lastTickRef.current !== null) {
        const dt = Math.min(0.08, (now - lastTickRef.current) / 1000)
        setElapsed((prev) => prev + dt * (slowMo ? 0.5 : 1))
      }
      lastTickRef.current = now
      rafId = window.requestAnimationFrame(step)
    }
    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [playing, slowMo])

  const { p, phase, tension } = computeRepCycle(elapsed, spec.cycleSec ?? 3.2, spec.isIsometric)

  const palette: Palette = isLight
    ? {
        fg: '#141417',
        backLimb: '#A1A1AA',
        equip: '#52525B',
        equipLight: '#D4D4D8',
        pad: '#E4E4E7',
        floor: 'rgba(17,17,19,0.14)',
        accent: '#C83E31',
        headFill: '#141417',
      }
    : {
        fg: '#F4F4F5',
        backLimb: '#52525B',
        equip: '#A1A1AA',
        equipLight: '#3F3F46',
        pad: '#27272A',
        floor: 'rgba(255,255,255,0.16)',
        accent: '#E05245',
        headFill: '#F4F4F5',
      }

  const primaryMuscleName = MUSCLES[exercise.primaryMuscle]?.name ?? ''

  return (
    <div
      className={`relative rounded-[24px] overflow-hidden select-none border ${
        isLight
          ? 'bg-[#F4F4F6] border-black/[0.06]'
          : 'bg-[#17171B] border-white/[0.08]'
      }`}
    >
      {/* Top Status Overlay */}
      {!compact && (
        <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <span
            className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full backdrop-blur-md ${
              isLight
                ? 'bg-white/85 text-[#111113] border border-black/8'
                : 'bg-black/55 text-white border border-white/12'
            }`}
          >
            <span
              className="w-1.5 h-1.5 rounded-full transition-transform"
              style={{
                backgroundColor: palette.accent,
                transform: `scale(${0.85 + tension * 0.45})`,
              }}
            />
            {phase}
          </span>
          <span
            className={`text-[10px] font-semibold px-2.5 py-1 rounded-full backdrop-blur-md ${
              isLight
                ? 'bg-white/80 text-zinc-600 border border-black/6'
                : 'bg-black/50 text-zinc-300 border border-white/10'
            }`}
          >
            {spec.tempoLabel}
          </span>
        </div>
      )}

      {/* Main 60fps Biomechanical Stage */}
      <svg
        viewBox="0 0 320 220"
        className={`w-full block ${compact ? 'h-32' : 'h-52'}`}
        role="img"
        aria-label={`${exercise.name} 动作示范动画`}
      >
        {/* Subtle studio architectural dot grid */}
        <defs>
          <pattern id="animGrid" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle
              cx="10"
              cy="10"
              r="0.8"
              fill={isLight ? 'rgba(17,17,19,0.07)' : 'rgba(255,255,255,0.06)'}
            />
          </pattern>
        </defs>
        <rect width="320" height="220" fill="url(#animGrid)" />

        {/* Floor Baseline */}
        <line x1="28" y1="194" x2="292" y2="194" stroke={palette.floor} strokeWidth="1.5" strokeLinecap="round" />

        {/* Articulated Rig Renderer */}
        <RigScene spec={spec} p={p} tension={tension} pal={palette} />
      </svg>

      {/* Bottom Controls Overlay */}
      {!compact && (
        <div className="absolute bottom-2.5 left-3 right-3 z-10 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full ${
              isLight ? 'bg-white/80 text-zinc-600' : 'bg-black/45 text-zinc-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: palette.accent }} />
            发力点：{primaryMuscleName}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSlowMo((v) => !v)}
              className={`press-scale inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                slowMo
                  ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113]'
                  : isLight
                    ? 'bg-white/90 text-zinc-700 border border-black/8'
                    : 'bg-black/55 text-zinc-200 border border-white/12'
              }`}
              aria-label="切换慢动作"
            >
              <Gauge className="w-3 h-3" />
              {slowMo ? '0.5× 慢放' : '1× 常速'}
            </button>

            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              className={`press-scale w-7 h-7 rounded-full flex items-center justify-center transition ${
                isLight
                  ? 'bg-[#111113] text-white'
                  : 'bg-white text-[#111113]'
              }`}
              aria-label={playing ? '暂停动画' : '播放动画'}
            >
              {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-0.5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ==================== PRIMITIVE STUDIO MANNEQUIN HELPERS ==================== */

function Limb({
  a,
  b,
  w = 9,
  color,
}: {
  a: Vec2
  b: Vec2
  w?: number
  color: string
}) {
  return (
    <line
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
    />
  )
}

function Head({ c, pal, facing = 1 }: { c: Vec2; pal: Palette; facing?: 1 | -1 | 0 }) {
  return (
    <g>
      <circle cx={c.x} cy={c.y} r="11.5" fill={pal.headFill} />
      {/* Minimalist cap visor echo of our 3D studio mascot */}
      {facing !== 0 && (
        <path
          d={
            facing === 1
              ? `M ${c.x - 4} ${c.y - 7} Q ${c.x + 8} ${c.y - 9} ${c.x + 15} ${c.y - 5}`
              : `M ${c.x + 4} ${c.y - 7} Q ${c.x - 8} ${c.y - 9} ${c.x - 15} ${c.y - 5}`
          }
          stroke={pal.headFill}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      )}
      <circle cx={c.x + (facing === 0 ? 0 : facing * 3)} cy={c.y - 8} r="1.8" fill={pal.accent} />
    </g>
  )
}

function TargetPulse({ at, tension, color }: { at: Vec2; tension: number; color: string }) {
  return (
    <g>
      <circle
        cx={at.x}
        cy={at.y}
        r={9 + tension * 8}
        fill={color}
        fillOpacity={0.12 + tension * 0.22}
      />
      <circle
        cx={at.x}
        cy={at.y}
        r={4 + tension * 2}
        fill={color}
        fillOpacity={0.45 + tension * 0.45}
      />
    </g>
  )
}

function BarbellSide({ at, pal, radius = 13 }: { at: Vec2; pal: Palette; radius?: number }) {
  return (
    <g>
      <circle cx={at.x} cy={at.y} r={radius} fill={pal.equip} fillOpacity="0.22" stroke={pal.equip} strokeWidth="2.4" />
      <circle cx={at.x} cy={at.y} r={radius * 0.45} fill={pal.equip} />
      <circle cx={at.x} cy={at.y} r="2.2" fill="#FFFFFF" />
    </g>
  )
}

function DumbbellSide({ at, pal, angle = 0 }: { at: Vec2; pal: Palette; angle?: number }) {
  return (
    <g transform={`translate(${at.x},${at.y}) rotate(${angle})`}>
      <rect x="-10" y="-2.2" width="20" height="4.4" rx="2" fill={pal.equip} />
      <rect x="-12" y="-7.5" width="5.5" height="15" rx="2.2" fill={pal.equip} />
      <rect x="6.5" y="-7.5" width="5.5" height="15" rx="2.2" fill={pal.equip} />
    </g>
  )
}

function BarbellFront({ left, right, pal }: { left: Vec2; right: Vec2; pal: Palette }) {
  const dx = right.x - left.x
  const dy = right.y - left.y
  const extL = { x: left.x - dx * 0.28, y: left.y - dy * 0.28 }
  const extR = { x: right.x + dx * 0.28, y: right.y + dy * 0.28 }
  return (
    <g>
      <line x1={extL.x} y1={extL.y} x2={extR.x} y2={extR.y} stroke={pal.equip} strokeWidth="3.5" strokeLinecap="round" />
      <rect x={extL.x - 4} y={extL.y - 12} width="6.5" height="24" rx="2.5" fill={pal.equip} />
      <rect x={extR.x - 2.5} y={extR.y - 12} width="6.5" height="24" rx="2.5" fill={pal.equip} />
    </g>
  )
}

function GuideArrow({ from, to, pal }: { from: Vec2; to: Vec2; pal: Palette }) {
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke={pal.accent}
      strokeOpacity="0.35"
      strokeWidth="1.5"
      strokeDasharray="3 4"
      strokeLinecap="round"
    />
  )
}

/* ==================== ALL 34 BIOMECHANICAL RIGS ==================== */

function RigScene({
  spec,
  p,
  tension,
  pal,
}: {
  spec: ExerciseAnimationSpec
  p: number
  tension: number
  pal: Palette
}) {
  const v = spec.variant ?? ''

  switch (spec.rig) {
    // 1. BENCH PRESS (flat, incline 30°, dumbbell, smith, close-grip)
    case 'bench_press': {
      const isIncline = v.includes('incline')
      const isDb = v.includes('dumbbell')
      const isSmith = v.includes('smith')
      const isTriceps = v === 'close_grip'

      const hip: Vec2 = { x: 174, y: 142 }
      const shoulder: Vec2 = isIncline ? { x: 124, y: 112 } : { x: 116, y: 140 }
      const head: Vec2 = isIncline ? { x: 108, y: 94 } : { x: 93, y: 136 }
      const knee: Vec2 = { x: 214, y: 148 }
      const foot: Vec2 = { x: 222, y: 192 }

      const handBottom: Vec2 = isIncline ? { x: 142, y: 108 } : { x: 134, y: 126 }
      const handTop: Vec2 = isIncline ? { x: 144, y: 54 } : { x: 134, y: 74 }
      const hand = lerpVec(handBottom, handTop, p)
      const elbow = solve2LinkIK(shoulder, hand, 30, 30, 1)
      const pulsePt = isTriceps ? pointAlong(shoulder, elbow, 0.55) : pointAlong(shoulder, hip, 0.25)

      return (
        <g>
          {/* Bench structure */}
          <line x1="120" y1="154" x2="120" y2="194" stroke={pal.equip} strokeWidth="4" strokeLinecap="round" />
          <line x1="196" y1="154" x2="196" y2="194" stroke={pal.equip} strokeWidth="4" strokeLinecap="round" />
          {isIncline ? (
            <>
              <line x1="98" y1="106" x2="162" y2="148" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
              <line x1="162" y1="148" x2="202" y2="148" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
            </>
          ) : (
            <line x1="94" y1="150" x2="202" y2="150" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
          )}
          {isSmith && (
            <line x1={handTop.x} y1="36" x2={handTop.x} y2="194" stroke={pal.equipLight} strokeWidth="3" />
          )}
          <GuideArrow from={handBottom} to={handTop} pal={pal} />

          {/* Legs */}
          <Limb a={hip} b={knee} w={10} color={pal.backLimb} />
          <Limb a={knee} b={foot} w={8.5} color={pal.backLimb} />
          {/* Torso */}
          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={head} pal={pal} facing={1} />
          <TargetPulse at={pulsePt} tension={tension} color={pal.accent} />
          {/* Pressing Arm */}
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          {isDb ? <DumbbellSide at={hand} pal={pal} /> : <BarbellSide at={hand} pal={pal} radius={13} />}
        </g>
      )
    }

    // 2. CHEST FLY (pec deck & cable crossover — clean front view)
    case 'chest_fly': {
      const isCable = v === 'cable'
      const shL: Vec2 = { x: 136, y: 92 }
      const shR: Vec2 = { x: 184, y: 92 }
      const handL = lerpVec({ x: 84, y: 102 }, { x: 147, y: 112 }, p)
      const handR = lerpVec({ x: 236, y: 102 }, { x: 173, y: 112 }, p)
      const elL = solve2LinkIK(shL, handL, 30, 28, 1)
      const elR = solve2LinkIK(shR, handR, 30, 28, -1)

      return (
        <g>
          {isCable ? (
            <>
              <line x1="48" y1="34" x2="48" y2="194" stroke={pal.equipLight} strokeWidth="4" />
              <line x1="272" y1="34" x2="272" y2="194" stroke={pal.equipLight} strokeWidth="4" />
              <line x1="48" y1="64" x2={handL.x} y2={handL.y} stroke={pal.equip} strokeWidth="1.8" />
              <line x1="272" y1="64" x2={handR.x} y2={handR.y} stroke={pal.equip} strokeWidth="1.8" />
            </>
          ) : (
            <>
              <rect x="142" y="78" width="36" height="72" rx="10" fill={pal.pad} />
              <line x1="160" y1="150" x2="160" y2="194" stroke={pal.equip} strokeWidth="5" />
              <line x1="130" y1="54" x2={handL.x} y2={handL.y} stroke={pal.equipLight} strokeWidth="4" strokeLinecap="round" />
              <line x1="190" y1="54" x2={handR.x} y2={handR.y} stroke={pal.equipLight} strokeWidth="4" strokeLinecap="round" />
            </>
          )}

          {/* Legs */}
          <Limb a={{ x: 148, y: 140 }} b={{ x: 138, y: 192 }} w={9.5} color={pal.backLimb} />
          <Limb a={{ x: 172, y: 140 }} b={{ x: 182, y: 192 }} w={9.5} color={pal.backLimb} />
          {/* Torso */}
          <rect x="136" y="88" width="48" height="56" rx="16" fill={pal.fg} />
          <Head c={{ x: 160, y: 65 }} pal={pal} facing={0} />
          <TargetPulse at={{ x: 160, y: 108 }} tension={tension} color={pal.accent} />

          <Limb a={shL} b={elL} w={8.5} color={pal.fg} />
          <Limb a={elL} b={handL} w={7.5} color={pal.fg} />
          <Limb a={shR} b={elR} w={8.5} color={pal.fg} />
          <Limb a={elR} b={handR} w={7.5} color={pal.fg} />
          <circle cx={handL.x} cy={handL.y} r="4.5" fill={pal.equip} />
          <circle cx={handR.x} cy={handR.y} r="4.5" fill={pal.equip} />
        </g>
      )
    }

    // 3. MACHINE CHEST PRESS (seated horizontal push)
    case 'machine_press': {
      const hip: Vec2 = { x: 122, y: 146 }
      const shoulder: Vec2 = { x: 120, y: 98 }
      const hand = lerpVec({ x: 138, y: 102 }, { x: 182, y: 100 }, p)
      const elbow = solve2LinkIK(shoulder, hand, 30, 28, 1)
      return (
        <g>
          <rect x="100" y="82" width="12" height="68" rx="5" fill={pal.pad} />
          <rect x="104" y="148" width="48" height="10" rx="5" fill={pal.pad} />
          <line x1="126" y1="158" x2="126" y2="194" stroke={pal.equip} strokeWidth="4" />
          <line x1="168" y1="48" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="4.5" strokeLinecap="round" />
          <GuideArrow from={{ x: 138, y: 102 }} to={{ x: 182, y: 100 }} pal={pal} />

          <Limb a={hip} b={{ x: 168, y: 148 }} w={10} color={pal.backLimb} />
          <Limb a={{ x: 168, y: 148 }} b={{ x: 172, y: 192 }} w={8.5} color={pal.backLimb} />
          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={{ x: 122, y: 74 }} pal={pal} facing={1} />
          <TargetPulse at={{ x: 130, y: 106 }} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          <circle cx={hand.x} cy={hand.y} r="5" fill={pal.equip} />
        </g>
      )
    }

    // 4. DIPS (chest leaned forward vs triceps upright)
    case 'dips': {
      const isChest = v === 'chest'
      const hand: Vec2 = { x: 160, y: 118 }
      const shTop: Vec2 = { x: isChest ? 166 : 158, y: 70 }
      const shBot: Vec2 = { x: isChest ? 174 : 160, y: 106 }
      const shoulder = lerpVec(shBot, shTop, p)
      const hip: Vec2 = { x: shoulder.x - (isChest ? 18 : 4), y: shoulder.y + 48 }
      const knee: Vec2 = { x: hip.x + 8, y: hip.y + 34 }
      const foot: Vec2 = { x: knee.x - 16, y: knee.y + 20 }
      const elbow = solve2LinkIK(shoulder, hand, 26, 26, -1)
      const pulsePt = isChest ? pointAlong(shoulder, hip, 0.25) : pointAlong(shoulder, elbow, 0.55)

      return (
        <g>
          {/* Parallel dip bars */}
          <line x1="112" y1="118" x2="212" y2="118" stroke={pal.equip} strokeWidth="5" strokeLinecap="round" />
          <line x1="120" y1="118" x2="120" y2="194" stroke={pal.equipLight} strokeWidth="4" />
          <line x1="204" y1="118" x2="204" y2="194" stroke={pal.equipLight} strokeWidth="4" />

          <Limb a={hip} b={knee} w={9.5} color={pal.backLimb} />
          <Limb a={knee} b={foot} w={8} color={pal.backLimb} />
          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={{ x: shoulder.x + (isChest ? 6 : 0), y: shoulder.y - 22 }} pal={pal} facing={1} />
          <TargetPulse at={pulsePt} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
        </g>
      )
    }

    // 5. PUSH-UP
    case 'pushup': {
      const foot: Vec2 = { x: 68, y: 188 }
      const hand: Vec2 = { x: 226, y: 188 }
      const shoulder = lerpVec({ x: 222, y: 164 }, { x: 218, y: 122 }, p)
      const hip = pointAlong(foot, shoulder, 0.55)
      const head: Vec2 = { x: shoulder.x + 22, y: shoulder.y - 6 }
      const elbow = solve2LinkIK(shoulder, hand, 30, 28, -1)

      return (
        <g>
          <GuideArrow from={{ x: 222, y: 164 }} to={{ x: 218, y: 122 }} pal={pal} />
          <Limb a={foot} b={hip} w={10} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={14} color={pal.fg} />
          <Head c={head} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, hip, 0.25)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
        </g>
      )
    }

    // 6. PULL-UP (front view)
    case 'pullup': {
      const handL: Vec2 = { x: 118, y: 38 }
      const handR: Vec2 = { x: 202, y: 38 }
      const yShift = lerp(52, 6, p)
      const shL: Vec2 = { x: 138, y: 52 + yShift }
      const shR: Vec2 = { x: 182, y: 52 + yShift }
      const elL = solve2LinkIK(shL, handL, 30, 30, 1)
      const elR = solve2LinkIK(shR, handR, 30, 30, -1)
      const hipY = 104 + yShift

      return (
        <g>
          <line x1="76" y1="38" x2="244" y2="38" stroke={pal.equip} strokeWidth="5.5" strokeLinecap="round" />
          <line x1="88" y1="38" x2="88" y2="194" stroke={pal.equipLight} strokeWidth="3.5" />
          <line x1="232" y1="38" x2="232" y2="194" stroke={pal.equipLight} strokeWidth="3.5" />

          <Limb a={{ x: 148, y: hipY }} b={{ x: 146, y: hipY + 46 }} w={9.5} color={pal.backLimb} />
          <Limb a={{ x: 172, y: hipY }} b={{ x: 174, y: hipY + 46 }} w={9.5} color={pal.backLimb} />
          <rect x="138" y={shL.y - 2} width="44" height="54" rx="15" fill={pal.fg} />
          <Head c={{ x: 160, y: shL.y - 22 }} pal={pal} facing={0} />
          <TargetPulse at={{ x: 140, y: shL.y + 22 }} tension={tension} color={pal.accent} />
          <TargetPulse at={{ x: 180, y: shL.y + 22 }} tension={tension} color={pal.accent} />
          <Limb a={shL} b={elL} w={8.5} color={pal.fg} />
          <Limb a={elL} b={handL} w={7.5} color={pal.fg} />
          <Limb a={shR} b={elR} w={8.5} color={pal.fg} />
          <Limb a={elR} b={handR} w={7.5} color={pal.fg} />
        </g>
      )
    }

    // 7. LAT PULLDOWN (wide / close front view)
    case 'lat_pulldown': {
      const halfGrip = v === 'close' ? 18 : 48
      const barY = lerp(42, 92, p)
      const handL: Vec2 = { x: 160 - halfGrip, y: barY }
      const handR: Vec2 = { x: 160 + halfGrip, y: barY }
      const shL: Vec2 = { x: 138, y: 102 }
      const shR: Vec2 = { x: 182, y: 102 }
      const elL = solve2LinkIK(shL, handL, 30, 30, 1)
      const elR = solve2LinkIK(shR, handR, 30, 30, -1)

      return (
        <g>
          {/* Pulley + Cable */}
          <circle cx="160" cy="18" r="6" fill={pal.equip} />
          <line x1="160" y1="22" x2="160" y2={barY} stroke={pal.equip} strokeWidth="2" />
          <line x1={handL.x - 10} y1={barY} x2={handR.x + 10} y2={barY} stroke={pal.equip} strokeWidth="4.5" strokeLinecap="round" />
          {/* Seat */}
          <rect x="132" y="156" width="56" height="9" rx="4.5" fill={pal.pad} />
          <line x1="160" y1="165" x2="160" y2="194" stroke={pal.equip} strokeWidth="4.5" />

          <Limb a={{ x: 146, y: 152 }} b={{ x: 136, y: 192 }} w={9.5} color={pal.backLimb} />
          <Limb a={{ x: 174, y: 152 }} b={{ x: 184, y: 192 }} w={9.5} color={pal.backLimb} />
          <rect x="138" y="98" width="44" height="54" rx="15" fill={pal.fg} />
          <Head c={{ x: 160, y: 76 }} pal={pal} facing={0} />
          <TargetPulse at={{ x: 140, y: 120 }} tension={tension} color={pal.accent} />
          <TargetPulse at={{ x: 180, y: 120 }} tension={tension} color={pal.accent} />

          <Limb a={shL} b={elL} w={8.5} color={pal.fg} />
          <Limb a={elL} b={handL} w={7.5} color={pal.fg} />
          <Limb a={shR} b={elR} w={8.5} color={pal.fg} />
          <Limb a={elR} b={handR} w={7.5} color={pal.fg} />
        </g>
      )
    }

    // 8. BENT-OVER ROW (barbell, single-arm DB, T-bar)
    case 'bent_row': {
      const isDb = v === 'single_db'
      const isTbar = v === 'tbar'
      const foot: Vec2 = { x: 122, y: 192 }
      const knee: Vec2 = { x: 138, y: 152 }
      const hip: Vec2 = { x: 112, y: 114 }
      const shoulder: Vec2 = { x: 168, y: 86 }
      const head: Vec2 = { x: 190, y: 76 }
      const hand = lerpVec({ x: 174, y: 146 }, { x: 146, y: 114 }, p)
      const elbow = solve2LinkIK(shoulder, hand, 30, 28, -1)

      return (
        <g>
          {isDb && (
            <>
              <rect x="176" y="132" width="54" height="10" rx="5" fill={pal.pad} />
              <line x1="202" y1="142" x2="202" y2="194" stroke={pal.equip} strokeWidth="4" />
              <Limb a={shoulder} b={{ x: 194, y: 132 }} w={8} color={pal.backLimb} />
            </>
          )}
          {isTbar && (
            <line x1="264" y1="192" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="4" strokeLinecap="round" />
          )}
          <GuideArrow from={{ x: 174, y: 146 }} to={{ x: 146, y: 114 }} pal={pal} />

          <Limb a={hip} b={knee} w={10} color={pal.backLimb} />
          <Limb a={knee} b={foot} w={8.5} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={head} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, hip, 0.35)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          {isDb ? <DumbbellSide at={hand} pal={pal} /> : <BarbellSide at={hand} pal={pal} radius={12} />}
        </g>
      )
    }

    // 9. SEATED ROW (cable / chest-supported)
    case 'seated_row': {
      const isSupported = v === 'supported'
      const hip: Vec2 = { x: 112, y: 148 }
      const shoulder: Vec2 = isSupported ? { x: 126, y: 98 } : { x: 110, y: 96 }
      const hand = lerpVec({ x: 180, y: 118 }, { x: 126, y: 120 }, p)
      const elbow = solve2LinkIK(shoulder, hand, 30, 28, -1)

      return (
        <g>
          {/* Bench & Pulley */}
          <rect x="86" y="156" width="66" height="9" rx="4.5" fill={pal.pad} />
          <line x1="118" y1="165" x2="118" y2="194" stroke={pal.equip} strokeWidth="4" />
          {isSupported && (
            <line x1="138" y1="88" x2="132" y2="148" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
          )}
          <line x1="256" y1="54" x2="256" y2="194" stroke={pal.equipLight} strokeWidth="4" />
          <circle cx="256" cy="118" r="5.5" fill={pal.equip} />
          <line x1="256" y1="118" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="2.2" />

          <Limb a={hip} b={{ x: 164, y: 150 }} w={10} color={pal.backLimb} />
          <Limb a={{ x: 164, y: 150 }} b={{ x: 204, y: 170 }} w={8.5} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: shoulder.x + 2, y: shoulder.y - 22 }} pal={pal} facing={1} />
          <TargetPulse at={{ x: shoulder.x - 4, y: shoulder.y + 18 }} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          <circle cx={hand.x} cy={hand.y} r="4.5" fill={pal.equip} />
        </g>
      )
    }

    // 10. STRAIGHT-ARM PULLDOWN
    case 'straight_arm_pulldown': {
      const foot: Vec2 = { x: 122, y: 192 }
      const hip: Vec2 = { x: 118, y: 122 }
      const shoulder: Vec2 = { x: 136, y: 76 }
      const ang = lerp(-0.3, 1.38, p)
      const hand: Vec2 = {
        x: shoulder.x + Math.cos(ang) * 56,
        y: shoulder.y + Math.sin(ang) * 56,
      }
      const elbow = solve2LinkIK(shoulder, hand, 30, 28, 1)

      return (
        <g>
          <line x1="246" y1="28" x2="246" y2="194" stroke={pal.equipLight} strokeWidth="4" />
          <circle cx="246" cy="36" r="5.5" fill={pal.equip} />
          <line x1="246" y1="36" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="2" />

          <Limb a={hip} b={{ x: 128, y: 158 }} w={10} color={pal.backLimb} />
          <Limb a={{ x: 128, y: 158 }} b={foot} w={8.5} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 146, y: 54 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, hip, 0.35)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          <circle cx={hand.x} cy={hand.y} r="4.5" fill={pal.equip} />
        </g>
      )
    }

    // 11. DEADLIFT & RDL
    case 'deadlift': {
      const isRdl = v === 'rdl'
      const foot: Vec2 = { x: 162, y: 192 }
      const hipTop: Vec2 = { x: 156, y: 114 }
      const shTop: Vec2 = { x: 158, y: 62 }
      const hipBot: Vec2 = isRdl ? { x: 112, y: 118 } : { x: 116, y: 136 }
      const shBot: Vec2 = isRdl ? { x: 174, y: 108 } : { x: 166, y: 106 }

      const hip = lerpVec(hipBot, hipTop, p)
      const shoulder = lerpVec(shBot, shTop, p)
      const knee = solve2LinkIK(hip, foot, 42, 42, -1)
      const head: Vec2 = {
        x: shoulder.x + lerp(18, 2, p),
        y: shoulder.y - lerp(10, 22, p),
      }
      const hand: Vec2 = {
        x: lerp(176, 168, p),
        y: Math.min(180, shoulder.y + 56),
      }
      const pulsePt = isRdl ? pointAlong(hip, knee, 0.5) : pointAlong(shoulder, hip, 0.65)

      return (
        <g>
          <GuideArrow from={{ x: 176, y: isRdl ? 164 : 178 }} to={{ x: 168, y: 118 }} pal={pal} />
          <Limb a={hip} b={knee} w={10.5} color={pal.backLimb} />
          <Limb a={knee} b={foot} w={9} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={head} pal={pal} facing={1} />
          <TargetPulse at={pulsePt} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={hand} w={8.5} color={pal.fg} />
          <BarbellSide at={hand} pal={pal} radius={14} />
        </g>
      )
    }

    // 12. BACK EXTENSION (45° Roman chair)
    case 'back_extension': {
      const foot: Vec2 = { x: 90, y: 184 }
      const hip: Vec2 = { x: 142, y: 136 }
      const shBot: Vec2 = { x: 170, y: 174 }
      const shTop: Vec2 = { x: 188, y: 96 }
      const shoulder = lerpVec(shBot, shTop, p)
      const head = pointAlong(hip, shoulder, 1.32)

      return (
        <g>
          <line x1="90" y1="194" x2="152" y2="144" stroke={pal.equip} strokeWidth="4" />
          <line x1="142" y1="144" x2="162" y2="194" stroke={pal.equip} strokeWidth="4" />
          <rect x="130" y="132" width="24" height="12" rx="6" fill={pal.pad} />

          <Limb a={foot} b={hip} w={10.5} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={head} pal={pal} facing={1} />
          <TargetPulse at={hip} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={pointAlong(shoulder, hip, 0.35)} w={8} color={pal.fg} />
        </g>
      )
    }

    // 13. SHRUG (front view)
    case 'shrug': {
      const lift = lerp(0, -14, p)
      const shL: Vec2 = { x: 136, y: 86 + lift }
      const shR: Vec2 = { x: 184, y: 86 + lift }
      const handL: Vec2 = { x: 126, y: 142 + lift }
      const handR: Vec2 = { x: 194, y: 142 + lift }

      return (
        <g>
          <Limb a={{ x: 148, y: 136 }} b={{ x: 144, y: 192 }} w={10} color={pal.backLimb} />
          <Limb a={{ x: 172, y: 136 }} b={{ x: 176, y: 192 }} w={10} color={pal.backLimb} />
          <rect x="138" y="84" width="44" height="54" rx="15" fill={pal.fg} />
          <Head c={{ x: 160, y: 58 }} pal={pal} facing={0} />
          <TargetPulse at={{ x: 144, y: 78 + lift }} tension={tension} color={pal.accent} />
          <TargetPulse at={{ x: 176, y: 78 + lift }} tension={tension} color={pal.accent} />

          <Limb a={shL} b={handL} w={8.5} color={pal.fg} />
          <Limb a={shR} b={handR} w={8.5} color={pal.fg} />
          <DumbbellSide at={handL} pal={pal} />
          <DumbbellSide at={handR} pal={pal} />
        </g>
      )
    }

    // 14. OVERHEAD PRESS (standing barbell / seated DB / Arnold)
    case 'overhead_press': {
      const isBar = v === 'standing_barbell'
      const isArnold = v === 'arnold'
      const shL: Vec2 = { x: 136, y: 98 }
      const shR: Vec2 = { x: 184, y: 98 }
      const botXOffset = isArnold ? 16 : 30
      const handL = lerpVec({ x: 160 - botXOffset, y: 92 }, { x: 136, y: 38 }, p)
      const handR = lerpVec({ x: 160 + botXOffset, y: 92 }, { x: 184, y: 38 }, p)
      const elL = solve2LinkIK(shL, handL, 28, 28, 1)
      const elR = solve2LinkIK(shR, handR, 28, 28, -1)

      return (
        <g>
          {!isBar && (
            <>
              <rect x="142" y="86" width="36" height="68" rx="10" fill={pal.pad} />
              <line x1="160" y1="154" x2="160" y2="194" stroke={pal.equip} strokeWidth="4.5" />
            </>
          )}
          <Limb a={{ x: 148, y: 146 }} b={{ x: 142, y: 192 }} w={9.5} color={pal.backLimb} />
          <Limb a={{ x: 172, y: 146 }} b={{ x: 178, y: 192 }} w={9.5} color={pal.backLimb} />
          <rect x="138" y="94" width="44" height="54" rx="15" fill={pal.fg} />
          <Head c={{ x: 160, y: 72 }} pal={pal} facing={0} />
          <TargetPulse at={shL} tension={tension} color={pal.accent} />
          <TargetPulse at={shR} tension={tension} color={pal.accent} />

          <Limb a={shL} b={elL} w={8.5} color={pal.fg} />
          <Limb a={elL} b={handL} w={7.5} color={pal.fg} />
          <Limb a={shR} b={elR} w={8.5} color={pal.fg} />
          <Limb a={elR} b={handR} w={7.5} color={pal.fg} />
          {isBar ? (
            <BarbellFront left={handL} right={handR} pal={pal} />
          ) : (
            <>
              <DumbbellSide at={handL} pal={pal} />
              <DumbbellSide at={handR} pal={pal} />
            </>
          )}
        </g>
      )
    }

    // 15. LATERAL RAISE (dumbbell / cable / machine)
    case 'lateral_raise': {
      const isCable = v === 'cable'
      const shL: Vec2 = { x: 138, y: 92 }
      const shR: Vec2 = { x: 182, y: 92 }
      const angR = lerp(1.38, -0.04, p)
      const angL = isCable ? 1.42 : lerp(Math.PI - 1.38, Math.PI + 0.04, p)
      const handL: Vec2 = { x: shL.x + Math.cos(angL) * 54, y: shL.y + Math.sin(angL) * 54 }
      const handR: Vec2 = { x: shR.x + Math.cos(angR) * 54, y: shR.y + Math.sin(angR) * 54 }
      const elL = solve2LinkIK(shL, handL, 28, 28, 1)
      const elR = solve2LinkIK(shR, handR, 28, 28, -1)

      return (
        <g>
          {isCable && (
            <>
              <line x1="72" y1="40" x2="72" y2="194" stroke={pal.equipLight} strokeWidth="4" />
              <circle cx="72" cy="182" r="5" fill={pal.equip} />
              <line x1="72" y1="182" x2={handR.x} y2={handR.y} stroke={pal.equip} strokeWidth="1.8" />
            </>
          )}
          <Limb a={{ x: 148, y: 142 }} b={{ x: 144, y: 192 }} w={9.5} color={pal.backLimb} />
          <Limb a={{ x: 172, y: 142 }} b={{ x: 176, y: 192 }} w={9.5} color={pal.backLimb} />
          <rect x="138" y="88" width="44" height="56" rx="15" fill={pal.fg} />
          <Head c={{ x: 160, y: 65 }} pal={pal} facing={0} />
          {!isCable && <TargetPulse at={shL} tension={tension} color={pal.accent} />}
          <TargetPulse at={shR} tension={tension} color={pal.accent} />

          <Limb a={shL} b={elL} w={8.5} color={pal.fg} />
          <Limb a={elL} b={handL} w={7.5} color={pal.fg} />
          <Limb a={shR} b={elR} w={8.5} color={pal.fg} />
          <Limb a={elR} b={handR} w={7.5} color={pal.fg} />
          {!isCable && <DumbbellSide at={handL} pal={pal} />}
          {isCable ? <circle cx={handR.x} cy={handR.y} r="4.5" fill={pal.equip} /> : <DumbbellSide at={handR} pal={pal} />}
        </g>
      )
    }

    // 16. REAR DELT (face pull / reverse fly / bent DB)
    case 'rear_delt_pull': {
      if (v === 'face_pull') {
        const hip: Vec2 = { x: 120, y: 132 }
        const shoulder: Vec2 = { x: 122, y: 82 }
        const hand = lerpVec({ x: 186, y: 74 }, { x: 138, y: 66 }, p)
        const elbow = solve2LinkIK(shoulder, hand, 30, 28, -1)
        return (
          <g>
            <line x1="252" y1="32" x2="252" y2="194" stroke={pal.equipLight} strokeWidth="4" />
            <circle cx="252" cy="70" r="5" fill={pal.equip} />
            <line x1="252" y1="70" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="2" />
            <Limb a={hip} b={{ x: 112, y: 192 }} w={10} color={pal.backLimb} />
            <Limb a={hip} b={{ x: 136, y: 192 }} w={10} color={pal.backLimb} />
            <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
            <Head c={{ x: 124, y: 60 }} pal={pal} facing={1} />
            <TargetPulse at={{ x: 118, y: 80 }} tension={tension} color={pal.accent} />
            <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
            <Limb a={elbow} b={hand} w={8} color={pal.fg} />
            <circle cx={hand.x} cy={hand.y} r="4.5" fill={pal.equip} />
          </g>
        )
      }
      // Bent-over rear delt fly / reverse pec deck (clean side-rear arc)
      const isBent = v === 'bent_db'
      const hip: Vec2 = { x: 124, y: isBent ? 116 : 142 }
      const shoulder: Vec2 = isBent ? { x: 174, y: 94 } : { x: 132, y: 94 }
      const hand = isBent
        ? lerpVec({ x: 176, y: 148 }, { x: 158, y: 94 }, p)
        : lerpVec({ x: 186, y: 96 }, { x: 112, y: 92 }, p)
      const elbow = solve2LinkIK(shoulder, hand, 29, 28, -1)
      return (
        <g>
          {!isBent && <rect x="144" y="88" width="12" height="62" rx="5" fill={pal.pad} />}
          <Limb a={hip} b={{ x: 138, y: 154 }} w={10} color={pal.backLimb} />
          <Limb a={{ x: 138, y: 154 }} b={{ x: 132, y: 192 }} w={8.5} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={isBent ? { x: 196, y: 86 } : { x: 134, y: 70 }} pal={pal} facing={1} />
          <TargetPulse at={shoulder} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          <DumbbellSide at={hand} pal={pal} />
        </g>
      )
    }

    // 17. BICEPS CURL (barbell / DB / hammer / incline / preacher / cable)
    case 'biceps_curl': {
      const isIncline = v === 'incline'
      const isPreacher = v === 'preacher'
      const isCable = v === 'cable'

      const hip: Vec2 = isIncline ? { x: 158, y: 146 } : { x: 138, y: 130 }
      const shoulder: Vec2 = isIncline ? { x: 126, y: 100 } : isPreacher ? { x: 142, y: 88 } : { x: 138, y: 78 }
      const elbow: Vec2 = isIncline
        ? { x: 122, y: 134 }
        : isPreacher
          ? { x: 170, y: 112 }
          : { x: 142, y: 114 }

      const startAng = isPreacher ? 0.55 : 1.48
      const endAng = isPreacher ? -1.15 : -0.85
      const ang = lerp(startAng, endAng, p)
      const hand: Vec2 = {
        x: elbow.x + Math.cos(ang) * 32,
        y: elbow.y + Math.sin(ang) * 32,
      }

      return (
        <g>
          {isIncline && (
            <>
              <line x1="106" y1="90" x2="154" y2="152" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
              <line x1="154" y1="152" x2="190" y2="152" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
              <line x1="154" y1="154" x2="154" y2="194" stroke={pal.equip} strokeWidth="4" />
            </>
          )}
          {isPreacher && (
            <>
              <line x1="156" y1="94" x2="186" y2="128" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
              <line x1="170" y1="116" x2="170" y2="194" stroke={pal.equip} strokeWidth="4" />
            </>
          )}
          {isCable && (
            <>
              <line x1="252" y1="42" x2="252" y2="194" stroke={pal.equipLight} strokeWidth="4" />
              <circle cx="252" cy="184" r="5" fill={pal.equip} />
              <line x1="252" y1="184" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="2" />
            </>
          )}

          <Limb a={hip} b={isIncline ? { x: 196, y: 150 } : { x: 142, y: 162 }} w={10} color={pal.backLimb} />
          <Limb a={isIncline ? { x: 196, y: 150 } : { x: 142, y: 162 }} b={isIncline ? { x: 202, y: 192 } : { x: 140, y: 192 }} w={8.5} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: shoulder.x + (isIncline ? -10 : 2), y: shoulder.y - 22 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, elbow, 0.55)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          {v === 'barbell' ? (
            <BarbellSide at={hand} pal={pal} radius={10} />
          ) : isCable ? (
            <circle cx={hand.x} cy={hand.y} r="4.5" fill={pal.equip} />
          ) : (
            <DumbbellSide at={hand} pal={pal} angle={v === 'hammer' ? 90 : 0} />
          )}
        </g>
      )
    }

    // 18. TRICEPS PUSHDOWN
    case 'triceps_pushdown': {
      const hip: Vec2 = { x: 126, y: 128 }
      const shoulder: Vec2 = { x: 132, y: 78 }
      const elbow: Vec2 = { x: 138, y: 112 }
      const ang = lerp(-0.52, 1.38, p)
      const hand: Vec2 = {
        x: elbow.x + Math.cos(ang) * 32,
        y: elbow.y + Math.sin(ang) * 32,
      }

      return (
        <g>
          <line x1="234" y1="26" x2="234" y2="194" stroke={pal.equipLight} strokeWidth="4" />
          <circle cx="234" cy="34" r="5" fill={pal.equip} />
          <line x1="234" y1="34" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="2" />

          <Limb a={hip} b={{ x: 126, y: 192 }} w={10} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 136, y: 56 }} pal={pal} facing={1} />
          <TargetPulse at={{ x: 131, y: 96 }} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          <circle cx={hand.x} cy={hand.y} r="4.5" fill={pal.equip} />
        </g>
      )
    }

    // 19. TRICEPS OVERHEAD EXTENSION
    case 'triceps_overhead': {
      const hip: Vec2 = { x: 158, y: 130 }
      const shoulder: Vec2 = { x: 170, y: 82 }
      const elbow: Vec2 = { x: 178, y: 50 }
      const ang = lerp(2.55, -0.35, p)
      const hand: Vec2 = {
        x: elbow.x + Math.cos(ang) * 32,
        y: elbow.y + Math.sin(ang) * 32,
      }

      return (
        <g>
          <line x1="76" y1="32" x2="76" y2="194" stroke={pal.equipLight} strokeWidth="4" />
          <circle cx="76" cy="112" r="5" fill={pal.equip} />
          <line x1="76" y1="112" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="2" />

          <Limb a={hip} b={{ x: 146, y: 192 }} w={10} color={pal.backLimb} />
          <Limb a={hip} b={{ x: 180, y: 192 }} w={10} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 184, y: 66 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, elbow, 0.55)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          <circle cx={hand.x} cy={hand.y} r="4.5" fill={pal.equip} />
        </g>
      )
    }

    // 20. SKULL CRUSHER (lying supine)
    case 'skull_crusher': {
      const hip: Vec2 = { x: 174, y: 142 }
      const shoulder: Vec2 = { x: 118, y: 140 }
      const elbow: Vec2 = { x: 108, y: 108 }
      const ang = lerp(2.6, -1.35, p)
      const hand: Vec2 = {
        x: elbow.x + Math.cos(ang) * 32,
        y: elbow.y + Math.sin(ang) * 32,
      }

      return (
        <g>
          <line x1="94" y1="150" x2="202" y2="150" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
          <line x1="120" y1="154" x2="120" y2="194" stroke={pal.equip} strokeWidth="4" />
          <line x1="192" y1="154" x2="192" y2="194" stroke={pal.equip} strokeWidth="4" />

          <Limb a={hip} b={{ x: 214, y: 148 }} w={10} color={pal.backLimb} />
          <Limb a={{ x: 214, y: 148 }} b={{ x: 222, y: 192 }} w={8.5} color={pal.backLimb} />
          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={{ x: 94, y: 136 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, elbow, 0.55)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
          <BarbellSide at={hand} pal={pal} radius={10} />
        </g>
      )
    }

    // 21. SQUAT (back, front, smith, hack)
    case 'squat': {
      const isFront = v === 'front'
      const isSmith = v === 'smith'
      const isHack = v === 'hack'
      const foot: Vec2 = { x: isHack ? 182 : 158, y: 192 }
      const hipTop: Vec2 = { x: isHack ? 140 : 152, y: 112 }
      const hipBot: Vec2 = { x: isHack ? 116 : 116, y: 148 }
      const hip = lerpVec(hipBot, hipTop, p)
      const shoulder: Vec2 = {
        x: hip.x + (isFront || isHack ? 4 : lerp(22, 4, p)),
        y: hip.y - 50,
      }
      const knee = solve2LinkIK(hip, foot, 44, 44, -1)
      const barPos: Vec2 = isFront
        ? { x: shoulder.x + 12, y: shoulder.y + 2 }
        : { x: shoulder.x - 4, y: shoulder.y - 2 }

      return (
        <g>
          {isSmith && (
            <line x1={barPos.x} y1="24" x2={barPos.x} y2="194" stroke={pal.equipLight} strokeWidth="3.5" />
          )}
          {isHack && (
            <line x1="94" y1="158" x2="152" y2="48" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
          )}
          <GuideArrow from={{ x: hipBot.x, y: hipBot.y - 52 }} to={{ x: hipTop.x, y: hipTop.y - 52 }} pal={pal} />

          <Limb a={hip} b={knee} w={11} color={pal.fg} />
          <Limb a={knee} b={foot} w={9.5} color={pal.fg} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: shoulder.x + 2, y: shoulder.y - 22 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(hip, knee, 0.55)} tension={tension} color={pal.accent} />

          {isFront ? (
            <Limb a={shoulder} b={{ x: shoulder.x + 24, y: shoulder.y + 2 }} w={8} color={pal.backLimb} />
          ) : (
            <Limb a={shoulder} b={{ x: shoulder.x - 10, y: shoulder.y + 20 }} w={8} color={pal.backLimb} />
          )}
          {!isHack && <BarbellSide at={barPos} pal={pal} radius={13} />}
        </g>
      )
    }

    // 22. LEG PRESS (45° sled)
    case 'leg_press': {
      const hip: Vec2 = { x: 118, y: 158 }
      const shoulder: Vec2 = { x: 86, y: 122 }
      const foot = lerpVec({ x: 170, y: 112 }, { x: 214, y: 74 }, p)
      const knee = solve2LinkIK(hip, foot, 44, 44, -1)

      return (
        <g>
          {/* 45° Sled Rails & Back Pad */}
          <line x1="72" y1="122" x2="114" y2="168" stroke={pal.pad} strokeWidth="10" strokeLinecap="round" />
          <line x1="152" y1="142" x2="246" y2="58" stroke={pal.equipLight} strokeWidth="4" />
          {/* Sliding Footplate */}
          <line
            x1={foot.x - 12}
            y1={foot.y - 16}
            x2={foot.x + 12}
            y2={foot.y + 16}
            stroke={pal.equip}
            strokeWidth="7"
            strokeLinecap="round"
          />

          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 70, y: 106 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(hip, knee, 0.55)} tension={tension} color={pal.accent} />
          <Limb a={hip} b={knee} w={11} color={pal.fg} />
          <Limb a={knee} b={foot} w={9.5} color={pal.fg} />
        </g>
      )
    }

    // 23. SPLIT SQUAT & LUNGE
    case 'split_squat': {
      const isBulgarian = v === 'bulgarian'
      const frontFoot: Vec2 = { x: 202, y: 192 }
      const rearFoot: Vec2 = isBulgarian ? { x: 96, y: 150 } : { x: 98, y: 192 }
      const hip = lerpVec({ x: 148, y: 150 }, { x: 150, y: 114 }, p)
      const shoulder: Vec2 = { x: hip.x + 6, y: hip.y - 48 }
      const frontKnee = solve2LinkIK(hip, frontFoot, 42, 42, -1)
      const rearKnee = solve2LinkIK(hip, rearFoot, 42, 42, -1)
      const hand: Vec2 = { x: shoulder.x + 2, y: shoulder.y + 44 }

      return (
        <g>
          {isBulgarian && (
            <>
              <rect x="74" y="150" width="38" height="10" rx="5" fill={pal.pad} />
              <line x1="92" y1="160" x2="92" y2="194" stroke={pal.equip} strokeWidth="4" />
            </>
          )}
          <Limb a={hip} b={rearKnee} w={10} color={pal.backLimb} />
          <Limb a={rearKnee} b={rearFoot} w={8.5} color={pal.backLimb} />
          <Limb a={hip} b={frontKnee} w={11} color={pal.fg} />
          <Limb a={frontKnee} b={frontFoot} w={9.5} color={pal.fg} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: shoulder.x + 2, y: shoulder.y - 22 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(hip, frontKnee, 0.5)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={hand} w={8} color={pal.fg} />
          <DumbbellSide at={hand} pal={pal} />
        </g>
      )
    }

    // 24. LEG EXTENSION
    case 'leg_extension': {
      const hip: Vec2 = { x: 118, y: 138 }
      const shoulder: Vec2 = { x: 108, y: 88 }
      const knee: Vec2 = { x: 168, y: 138 }
      const ang = lerp(1.52, 0.04, p)
      const foot: Vec2 = { x: knee.x + Math.cos(ang) * 46, y: knee.y + Math.sin(ang) * 46 }

      return (
        <g>
          <rect x="92" y="76" width="12" height="68" rx="5" fill={pal.pad} />
          <rect x="102" y="144" width="68" height="10" rx="5" fill={pal.pad} />
          <line x1="136" y1="154" x2="136" y2="194" stroke={pal.equip} strokeWidth="4" />
          <line x1={knee.x} y1={knee.y + 4} x2={foot.x} y2={foot.y} stroke={pal.equipLight} strokeWidth="3.5" />

          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 108, y: 64 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(hip, knee, 0.55)} tension={tension} color={pal.accent} />
          <Limb a={hip} b={knee} w={11} color={pal.fg} />
          <Limb a={knee} b={foot} w={9.5} color={pal.fg} />
          <circle cx={foot.x + 2} cy={foot.y} r="6.5" fill={pal.equip} />
        </g>
      )
    }

    // 25. SEATED LEG CURL
    case 'leg_curl_seated': {
      const hip: Vec2 = { x: 118, y: 134 }
      const shoulder: Vec2 = { x: 110, y: 84 }
      const knee: Vec2 = { x: 168, y: 134 }
      const ang = lerp(0.12, 1.78, p)
      const foot: Vec2 = { x: knee.x + Math.cos(ang) * 46, y: knee.y + Math.sin(ang) * 46 }

      return (
        <g>
          <rect x="94" y="72" width="12" height="68" rx="5" fill={pal.pad} />
          <rect x="102" y="140" width="66" height="10" rx="5" fill={pal.pad} />
          <line x1="132" y1="150" x2="132" y2="194" stroke={pal.equip} strokeWidth="4" />
          <circle cx="152" cy="122" r="6" fill={pal.equipLight} />

          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 110, y: 60 }} pal={pal} facing={1} />
          <TargetPulse at={{ x: 144, y: 140 }} tension={tension} color={pal.accent} />
          <Limb a={hip} b={knee} w={11} color={pal.fg} />
          <Limb a={knee} b={foot} w={9.5} color={pal.fg} />
          <circle cx={foot.x} cy={foot.y} r="6" fill={pal.equip} />
        </g>
      )
    }

    // 26. LYING LEG CURL
    case 'leg_curl_lying': {
      const shoulder: Vec2 = { x: 100, y: 140 }
      const hip: Vec2 = { x: 150, y: 140 }
      const knee: Vec2 = { x: 198, y: 142 }
      const ang = lerp(0.06, -1.75, p)
      const foot: Vec2 = { x: knee.x + Math.cos(ang) * 44, y: knee.y + Math.sin(ang) * 44 }

      return (
        <g>
          <rect x="86" y="148" width="124" height="10" rx="5" fill={pal.pad} />
          <line x1="108" y1="158" x2="108" y2="194" stroke={pal.equip} strokeWidth="4" />
          <line x1="190" y1="158" x2="190" y2="194" stroke={pal.equip} strokeWidth="4" />

          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={{ x: 78, y: 134 }} pal={pal} facing={-1} />
          <TargetPulse at={{ x: 174, y: 136 }} tension={tension} color={pal.accent} />
          <Limb a={hip} b={knee} w={11} color={pal.fg} />
          <Limb a={knee} b={foot} w={9.5} color={pal.fg} />
          <circle cx={foot.x} cy={foot.y} r="6" fill={pal.equip} />
        </g>
      )
    }

    // 27. BARBELL HIP THRUST
    case 'hip_thrust': {
      const shoulder: Vec2 = { x: 106, y: 136 }
      const foot: Vec2 = { x: 212, y: 192 }
      const hip = lerpVec({ x: 144, y: 174 }, { x: 150, y: 136 }, p)
      const knee = solve2LinkIK(hip, foot, 46, 46, -1)

      return (
        <g>
          <rect x="66" y="140" width="44" height="54" rx="8" fill={pal.pad} />
          <GuideArrow from={{ x: 144, y: 174 }} to={{ x: 150, y: 136 }} pal={pal} />

          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={{ x: 88, y: 124 }} pal={pal} facing={1} />
          <TargetPulse at={hip} tension={tension} color={pal.accent} />
          <Limb a={hip} b={knee} w={11} color={pal.fg} />
          <Limb a={knee} b={foot} w={9.5} color={pal.fg} />
          <BarbellSide at={{ x: hip.x + 2, y: hip.y - 6 }} pal={pal} radius={13} />
        </g>
      )
    }

    // 28. CALF RAISE (standing / seated)
    case 'calf_raise': {
      const isSeated = v === 'seated'
      const lift = lerp(4, -14, p)
      if (isSeated) {
        const hip: Vec2 = { x: 120, y: 134 }
        const knee: Vec2 = { x: 172, y: 134 + lift }
        const toe: Vec2 = { x: 178, y: 184 }
        return (
          <g>
            <rect x="96" y="142" width="44" height="10" rx="5" fill={pal.pad} />
            <line x1="118" y1="152" x2="118" y2="194" stroke={pal.equip} strokeWidth="4" />
            <rect x="166" y="184" width="24" height="10" rx="3" fill={pal.pad} />
            <rect x="158" y={knee.y - 16} width="26" height="10" rx="5" fill={pal.equip} />

            <Limb a={hip} b={{ x: 118, y: 84 }} w={15} color={pal.fg} />
            <Head c={{ x: 118, y: 60 }} pal={pal} facing={1} />
            <Limb a={hip} b={knee} w={11} color={pal.fg} />
            <Limb a={knee} b={toe} w={9.5} color={pal.fg} />
            <TargetPulse at={pointAlong(knee, toe, 0.45)} tension={tension} color={pal.accent} />
          </g>
        )
      }
      const toe: Vec2 = { x: 162, y: 182 }
      const ankle: Vec2 = { x: 156, y: 180 + lift }
      const hip: Vec2 = { x: 156, y: 108 + lift }
      const shoulder: Vec2 = { x: 156, y: 58 + lift }
      return (
        <g>
          <rect x="148" y="184" width="28" height="10" rx="3" fill={pal.pad} />
          <Limb a={toe} b={ankle} w={7} color={pal.fg} />
          <Limb a={ankle} b={hip} w={10.5} color={pal.fg} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 156, y: 36 + lift }} pal={pal} facing={1} />
          <TargetPulse at={{ x: 154, y: 156 + lift }} tension={tension} color={pal.accent} />
        </g>
      )
    }

    // 29. HANGING LEG RAISE
    case 'hanging_leg_raise': {
      const hand: Vec2 = { x: 144, y: 28 }
      const shoulder: Vec2 = { x: 144, y: 74 }
      const hip: Vec2 = { x: 144, y: 120 }
      const ang = lerp(1.54, -0.18, p)
      const knee: Vec2 = { x: hip.x + Math.cos(ang) * 38, y: hip.y + Math.sin(ang) * 38 }
      const foot: Vec2 = { x: knee.x + Math.cos(ang + 0.35) * 36, y: knee.y + Math.sin(ang + 0.35) * 36 }

      return (
        <g>
          <line x1="100" y1="28" x2="200" y2="28" stroke={pal.equip} strokeWidth="5" strokeLinecap="round" />
          <Limb a={hand} b={shoulder} w={8.5} color={pal.backLimb} />
          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={{ x: 148, y: 56 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, hip, 0.72)} tension={tension} color={pal.accent} />
          <Limb a={hip} b={knee} w={10.5} color={pal.fg} />
          <Limb a={knee} b={foot} w={9} color={pal.fg} />
        </g>
      )
    }

    // 30. CABLE CRUNCH
    case 'cable_crunch': {
      const knee: Vec2 = { x: 132, y: 188 }
      const hip: Vec2 = { x: 118, y: 144 }
      const shoulder = lerpVec({ x: 130, y: 94 }, { x: 168, y: 142 }, p)
      const head = { x: shoulder.x + lerp(6, 18, p), y: shoulder.y - lerp(20, 6, p) }
      const hand = { x: head.x - 4, y: head.y + 4 }

      return (
        <g>
          <line x1="238" y1="24" x2="238" y2="194" stroke={pal.equipLight} strokeWidth="4" />
          <circle cx="238" cy="34" r="5" fill={pal.equip} />
          <line x1="238" y1="34" x2={hand.x} y2={hand.y} stroke={pal.equip} strokeWidth="2" />

          <Limb a={{ x: 96, y: 190 }} b={knee} w={9} color={pal.backLimb} />
          <Limb a={knee} b={hip} w={10.5} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={head} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(hip, shoulder, 0.45)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={hand} w={8} color={pal.fg} />
        </g>
      )
    }

    // 31. AB WHEEL ROLLOUT
    case 'ab_wheel': {
      const knee: Vec2 = { x: 86, y: 188 }
      const hip = lerpVec({ x: 96, y: 142 }, { x: 144, y: 162 }, p)
      const shoulder = lerpVec({ x: 136, y: 126 }, { x: 204, y: 158 }, p)
      const wheel: Vec2 = lerpVec({ x: 144, y: 182 }, { x: 248, y: 182 }, p)

      return (
        <g>
          <Limb a={{ x: 64, y: 190 }} b={knee} w={8.5} color={pal.backLimb} />
          <Limb a={knee} b={hip} w={10} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: shoulder.x + 18, y: shoulder.y - 10 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(hip, shoulder, 0.5)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={wheel} w={8.5} color={pal.fg} />
          <circle cx={wheel.x} cy={wheel.y} r="10" fill={pal.equip} fillOpacity="0.25" stroke={pal.equip} strokeWidth="3" />
          <circle cx={wheel.x} cy={wheel.y} r="3" fill={pal.equip} />
        </g>
      )
    }

    // 32. PLANK (isometric)
    case 'plank': {
      const breath = (p - 0.5) * 3
      const foot: Vec2 = { x: 68, y: 188 }
      const hip: Vec2 = { x: 150, y: 148 + breath }
      const shoulder: Vec2 = { x: 214, y: 138 + breath }
      const elbow: Vec2 = { x: 214, y: 186 }
      const hand: Vec2 = { x: 242, y: 186 }

      return (
        <g>
          <Limb a={foot} b={hip} w={10} color={pal.backLimb} />
          <Limb a={hip} b={shoulder} w={15} color={pal.fg} />
          <Head c={{ x: 236, y: 132 + breath }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(hip, shoulder, 0.4)} tension={tension} color={pal.accent} />
          <Limb a={shoulder} b={elbow} w={9} color={pal.fg} />
          <Limb a={elbow} b={hand} w={8} color={pal.fg} />
        </g>
      )
    }

    // 33. RUSSIAN TWIST
    case 'russian_twist': {
      const twistX = lerp(-42, 42, p)
      const hip: Vec2 = { x: 160, y: 168 }
      const sh: Vec2 = { x: 160 + twistX * 0.14, y: 116 }
      const hand: Vec2 = { x: 160 + twistX, y: 140 }

      return (
        <g>
          <Limb a={hip} b={{ x: 140, y: 148 }} w={9.5} color={pal.backLimb} />
          <Limb a={hip} b={{ x: 180, y: 148 }} w={9.5} color={pal.backLimb} />
          <Limb a={{ x: 140, y: 148 }} b={{ x: 144, y: 178 }} w={8} color={pal.backLimb} />
          <Limb a={{ x: 180, y: 148 }} b={{ x: 176, y: 178 }} w={8} color={pal.backLimb} />

          <Limb a={hip} b={sh} w={16} color={pal.fg} />
          <Head c={{ x: 160 + twistX * 0.18, y: 92 }} pal={pal} facing={0} />
          <TargetPulse at={{ x: 160, y: 142 }} tension={tension} color={pal.accent} />
          <Limb a={{ x: sh.x - 14, y: sh.y + 4 }} b={hand} w={8} color={pal.fg} />
          <Limb a={{ x: sh.x + 14, y: sh.y + 4 }} b={hand} w={8} color={pal.fg} />
          <BarbellSide at={hand} pal={pal} radius={9} />
        </g>
      )
    }

    // 34. REVERSE CRUNCH
    case 'reverse_crunch':
    default: {
      const shoulder: Vec2 = { x: 114, y: 180 }
      const hip = lerpVec({ x: 164, y: 182 }, { x: 152, y: 158 }, p)
      const knee = lerpVec({ x: 204, y: 154 }, { x: 136, y: 118 }, p)
      const foot = lerpVec({ x: 236, y: 174 }, { x: 168, y: 130 }, p)

      return (
        <g>
          <Limb a={shoulder} b={hip} w={15} color={pal.fg} />
          <Head c={{ x: 90, y: 174 }} pal={pal} facing={1} />
          <TargetPulse at={pointAlong(shoulder, hip, 0.7)} tension={tension} color={pal.accent} />
          <Limb a={hip} b={knee} w={10.5} color={pal.fg} />
          <Limb a={knee} b={foot} w={9} color={pal.fg} />
        </g>
      )
    }
  }
}
