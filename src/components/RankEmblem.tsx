import React from 'react'
import type { RankTierSpec } from '../utils/progressionRank'

interface RankEmblemProps {
  tier: RankTierSpec
  division?: 'III' | 'II' | 'I' | '★'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  locked?: boolean
}

/**
 * Architectural brushed-metal hexagonal shield emblem for the 7 IronLog Rank Tiers.
 * Pure lightweight SVG with zero external asset dependencies.
 */
export const RankEmblem: React.FC<RankEmblemProps> = ({
  tier,
  division,
  size = 'md',
  locked = false,
}) => {
  const dim = size === 'xs' ? 20 : size === 'sm' ? 32 : size === 'md' ? 46 : 74
  const gradId = `rank_grad_${tier.id}_${size}_${locked ? 'l' : 'u'}`
  const rimId = `rank_rim_${tier.id}_${size}_${locked ? 'l' : 'u'}`

  const c1 = locked ? '#52525B' : tier.primaryColor
  const c2 = locked ? '#71717A' : tier.secondaryColor
  const acc = locked ? '#A1A1AA' : tier.accentColor
  const isHighTier = !locked && (tier.id === 'gold' || tier.id === 'platinum' || tier.id === 'obsidian' || tier.id === 'legend')

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 64 64"
      className={`shrink-0 select-none ${locked ? 'opacity-45 grayscale' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor={c2} />
          <stop offset="52%" stopColor={c1} />
          <stop offset="100%" stopColor="#121215" />
        </linearGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={acc} stopOpacity="0.95" />
          <stop offset="50%" stopColor={c2} stopOpacity="0.6" />
          <stop offset="100%" stopColor={acc} stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* Outer crown wing accents for high tiers */}
      {isHighTier && (
        <g opacity="0.85">
          <path d="M 10 22 L 4 14 L 15 16 Z" fill={acc} />
          <path d="M 54 22 L 60 14 L 49 16 Z" fill={acc} />
        </g>
      )}
      {!locked && tier.id === 'legend' && (
        <path d="M 24 8 L 32 2 L 40 8 L 36 11 L 28 11 Z" fill="#E6E482" />
      )}

      {/* Main architectural hexagonal shield */}
      <path
        d="M 32 6 L 54 17 L 54 39 C 54 49 44 55.5 32 60 C 20 55.5 10 49 10 39 L 10 17 Z"
        fill={`url(#${gradId})`}
        stroke={`url(#${rimId})`}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Inner bevel frame */}
      <path
        d="M 32 11.5 L 48.5 20 L 48.5 38 C 48.5 45.5 41 50.8 32 54.4 C 23 50.8 15.5 45.5 15.5 38 L 15.5 20 Z"
        fill="none"
        stroke={acc}
        strokeOpacity="0.32"
        strokeWidth="1.2"
      />

      {/* Subtle top chevron highlight */}
      <path
        d="M 22 22 L 32 16 L 42 22"
        fill="none"
        stroke={acc}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.82"
      />

      {/* Center division / crest text */}
      {division && size !== 'xs' ? (
        <text
          x="32"
          y="39.5"
          textAnchor="middle"
          fill={acc}
          fontSize={division === '★' ? '20' : '15.5'}
          fontWeight="800"
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          letterSpacing="0.5"
        >
          {division}
        </text>
      ) : (
        <polygon points="32,26 39,34 32,42 25,34" fill={acc} opacity="0.92" />
      )}

      {/* Bottom accent bar */}
      <line
        x1="24"
        y1="47.5"
        x2="40"
        y2="47.5"
        stroke={acc}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.65"
      />
    </svg>
  )
}
