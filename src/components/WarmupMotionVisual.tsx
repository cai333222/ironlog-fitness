import React from 'react'
import type { WarmupDrill } from '../data/warmups'

interface WarmupMotionVisualProps {
  drill: WarmupDrill
  isLight?: boolean
  size?: 'thumb' | 'card'
}

/**
 * Lightweight, 60fps zero-JS-tick anatomical motion diagram for pre-workout mobility & activation drills.
 * Uses native SVG SMIL animations that stay off the JS main thread and work offline in iOS Safari PWA.
 */
export const WarmupMotionVisual: React.FC<WarmupMotionVisualProps> = ({
  drill,
  isLight = true,
  size = 'card',
}) => {
  const ink = isLight ? '#18181B' : '#F4F4F5'
  const muted = isLight ? '#A1A1AA' : '#52525B'
  const accent = drill.phase === 'activation' ? '#C83E31' : '#8C8936'
  const surface = isLight ? '#F3F4F6' : '#18181C'
  const strokeMain = size === 'thumb' ? 3.6 : 3.2

  const renderGlyph = () => {
    switch (drill.motion) {
      case 'shoulder_pass':
      case 'arm_circle':
      case 'wall_slide':
        return (
          <g>
            {/* Torso & head */}
            <circle cx="60" cy="28" r="7.5" fill={ink} />
            <line x1="60" y1="36" x2="60" y2="68" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
            <line x1="60" y1="68" x2="50" y2="92" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
            <line x1="60" y1="68" x2="70" y2="92" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
            {/* Motion arc */}
            <path
              d="M 26 52 A 34 34 0 0 1 94 52"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeDasharray="3 3"
              opacity="0.7"
            />
            {/* Animated overhead arms + band */}
            <g>
              <line x1="60" y1="43" x2="31" y2="30" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="60" y1="43" x2="89" y2="30" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="28" y1="29" x2="92" y2="29" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 16; 0 -10; 0 16"
                dur="2.6s"
                repeatCount="indefinite"
              />
            </g>
          </g>
        )

      case 'external_rot':
      case 'band_pull_apart':
      case 'ytwl':
        return (
          <g>
            {/* Torso */}
            <circle cx="60" cy="27" r="7.5" fill={ink} />
            <line x1="60" y1="35" x2="60" y2="69" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
            <line x1="60" y1="69" x2="51" y2="92" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
            <line x1="60" y1="69" x2="69" y2="92" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
            {/* Elastic tension band */}
            <line x1="34" y1="48" x2="86" y2="48" stroke={accent} strokeWidth="2.4" strokeLinecap="round" opacity="0.85">
              <animate attributeName="x1" values="46;24;46" dur="2.4s" repeatCount="indefinite" />
              <animate attributeName="x2" values="74;96;74" dur="2.4s" repeatCount="indefinite" />
            </line>
            {/* Left arm expanding outward */}
            <line x1="60" y1="44" x2="34" y2="48" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round">
              <animate attributeName="x2" values="46;24;46" dur="2.4s" repeatCount="indefinite" />
            </line>
            {/* Right arm expanding outward */}
            <line x1="60" y1="44" x2="86" y2="48" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round">
              <animate attributeName="x2" values="74;96;74" dur="2.4s" repeatCount="indefinite" />
            </line>
            {/* Scapula glow */}
            <circle cx="60" cy="46" r="5" fill={accent} opacity="0.25">
              <animate attributeName="r" values="3.5;7.5;3.5" dur="2.4s" repeatCount="indefinite" />
            </circle>
          </g>
        )

      case 'scap_hang':
      case 'lat_stretch':
        return (
          <g>
            {/* Overhead bar */}
            <line x1="22" y1="16" x2="98" y2="16" stroke={muted} strokeWidth="3.5" strokeLinecap="round" />
            {/* Fixed arms gripping bar */}
            <line x1="42" y1="16" x2="48" y2="42" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
            <line x1="78" y1="16" x2="72" y2="42" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
            {/* Animated scapular depression */}
            <g>
              <circle cx="60" cy="34" r="7" fill={ink} />
              <line x1="48" y1="44" x2="72" y2="44" stroke={accent} strokeWidth="3" strokeLinecap="round" />
              <line x1="60" y1="44" x2="60" y2="73" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="60" y1="73" x2="54" y2="93" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="60" y1="73" x2="66" y2="93" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 4; 0 -6; 0 4"
                dur="2.2s"
                repeatCount="indefinite"
              />
            </g>
          </g>
        )

      case 'thoracic_open':
      case 'cat_cow':
      case 'scap_pushup':
      case 'dead_bug':
        return (
          <g>
            {/* Floor line */}
            <line x1="16" y1="84" x2="104" y2="84" stroke={muted} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
            {/* Grounded limbs */}
            <line x1="36" y1="54" x2="36" y2="84" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
            <line x1="82" y1="56" x2="82" y2="84" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
            <circle cx="24" cy="48" r="6.5" fill={ink} />
            {/* Animated arching / flexing thoracic spine */}
            <path d="M 34 54 Q 59 42 82 56" fill="none" stroke={accent} strokeWidth={strokeMain + 0.5} strokeLinecap="round">
              <animate
                attributeName="d"
                values="M 34 54 Q 59 38 82 56; M 34 54 Q 59 66 82 56; M 34 54 Q 59 38 82 56"
                dur="2.8s"
                repeatCount="indefinite"
              />
            </path>
            <circle cx="59" cy="52" r="4.5" fill={accent} opacity="0.28">
              <animate attributeName="cy" values="45;60;45" dur="2.8s" repeatCount="indefinite" />
            </circle>
          </g>
        )

      case 'world_stretch':
      case 'squat_pry':
      case 'ankle_rock':
      case 'hip_9090':
        return (
          <g>
            {/* Floor */}
            <line x1="16" y1="88" x2="104" y2="88" stroke={muted} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
            {/* Dynamic squat / lunge lower-body movement */}
            <g>
              <circle cx="54" cy="34" r="7" fill={ink} />
              <line x1="54" y1="42" x2="48" y2="64" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="48" y1="64" x2="72" y2="68" stroke={accent} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="72" y1="68" x2="76" y2="88" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="48" y1="64" x2="32" y2="88" stroke={muted} strokeWidth={strokeMain} strokeLinecap="round" />
              <line x1="54" y1="47" x2="78" y2="42" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 -4; 6 6; 0 -4"
                dur="2.5s"
                repeatCount="indefinite"
              />
            </g>
            {/* Hip / ankle focus ring */}
            <circle cx="72" cy="70" r="6" fill="none" stroke={accent} strokeWidth="1.8" opacity="0.6">
              <animate attributeName="r" values="4;8;4" dur="2.5s" repeatCount="indefinite" />
            </circle>
          </g>
        )

      case 'glute_bridge':
        return (
          <g>
            {/* Floor */}
            <line x1="16" y1="84" x2="104" y2="84" stroke={muted} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
            <circle cx="24" cy="77" r="6.5" fill={ink} />
            {/* Animated hip bridge */}
            <path d="M 32 82 L 62 58 L 84 82" fill="none" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" strokeLinejoin="round">
              <animate
                attributeName="d"
                values="M 32 82 L 62 76 L 84 82; M 32 82 L 62 52 L 84 82; M 32 82 L 62 76 L 84 82"
                dur="2.4s"
                repeatCount="indefinite"
              />
            </path>
            <circle cx="62" cy="64" r="5" fill={accent} opacity="0.45">
              <animate attributeName="cy" values="75;52;75" dur="2.4s" repeatCount="indefinite" />
            </circle>
          </g>
        )

      case 'wrist_prep':
      default:
        return (
          <g>
            <circle cx="60" cy="52" r="24" fill="none" stroke={muted} strokeWidth="2" strokeDasharray="4 4" />
            <g>
              <circle cx="60" cy="28" r="5.5" fill={accent} />
              <line x1="60" y1="52" x2="60" y2="28" stroke={ink} strokeWidth={strokeMain} strokeLinecap="round" />
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 60 52"
                to="360 60 52"
                dur="3s"
                repeatCount="indefinite"
              />
            </g>
            <circle cx="60" cy="52" r="4.5" fill={ink} />
          </g>
        )
    }
  }

  if (size === 'thumb') {
    return (
      <div
        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
          isLight ? 'border-black/[0.06]' : 'border-white/[0.08]'
        }`}
        style={{ background: surface }}
      >
        <svg viewBox="0 0 120 104" className="w-9 h-9" aria-hidden="true">
          {renderGlyph()}
        </svg>
      </div>
    )
  }

  return (
    <div
      className={`relative rounded-[22px] overflow-hidden border ${
        isLight ? 'border-black/[0.06]' : 'border-white/[0.08]'
      }`}
      style={{ background: surface }}
    >
      <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-bold pointer-events-none">
        <span
          className={`px-2 py-0.5 rounded-full ${
            isLight
              ? 'bg-white/85 text-zinc-800 border border-black/8'
              : 'bg-black/50 text-zinc-200 border border-white/10'
          }`}
        >
          {drill.phase === 'mobility' ? '关节活动 · 慢速控制' : '目标激活 · 建立神经连接'}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full tabular-nums ${
            isLight ? 'bg-black/6 text-zinc-700' : 'bg-white/10 text-zinc-200'
          }`}
        >
          {drill.equipment}
        </span>
      </div>
      <svg viewBox="0 0 120 104" className="w-full h-[142px] pt-4" aria-hidden="true">
        {renderGlyph()}
      </svg>
    </div>
  )
}
