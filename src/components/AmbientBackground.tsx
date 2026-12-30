import React from 'react'
import type { AppTheme } from '../types/fitness'

interface AmbientBackgroundProps {
  theme: AppTheme
}

/**
 * Editorial studio backdrop adapting cleanly to SOMA silver-alabaster biometric mist,
 * Gallery White, and Matte Obsidian — pure CSS gradients (zero GPU blur cost).
 */
export const AmbientBackground: React.FC<AmbientBackgroundProps> = React.memo(({ theme }) => {
  const isSoma = theme === 'soma'
  const isDark = theme === 'dark'

  const background = isSoma
    ? 'radial-gradient(420px 360px at 88% 6%, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0) 70%), radial-gradient(360px 320px at 14% 26%, rgba(232,230,140,0.12) 0%, rgba(232,230,140,0) 68%), radial-gradient(420px 420px at 10% 82%, rgba(196,200,210,0.42) 0%, rgba(196,200,210,0) 72%), linear-gradient(180deg, #ECEEF2 0%, #E5E7EC 50%, #DCDEE5 100%)'
    : isDark
      ? 'radial-gradient(340px 340px at 92% 4%, rgba(63,63,70,0.22) 0%, rgba(63,63,70,0) 70%), radial-gradient(380px 380px at 6% 52%, rgba(39,39,42,0.32) 0%, rgba(39,39,42,0) 72%), linear-gradient(180deg, #111114 0%, #0D0D10 52%, #09090B 100%)'
      : 'radial-gradient(360px 360px at 92% 4%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 70%), radial-gradient(380px 380px at 6% 52%, rgba(212,212,216,0.34) 0%, rgba(212,212,216,0) 72%), linear-gradient(180deg, #FAFAFB 0%, #F4F4F6 52%, #ECEEF0 100%)'

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      <div className="absolute inset-0 transition-colors duration-300" style={{ background }} />

      {/* Minimalist curved hairline arcs inspired by SOMA biometric instruments */}
      <svg
        viewBox="0 0 400 840"
        className="absolute inset-0 w-full h-full opacity-70"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle
          cx="340"
          cy="140"
          r="210"
          fill="none"
          stroke={
            isDark
              ? 'rgba(255,255,255,0.04)'
              : isSoma
                ? 'rgba(255,255,255,0.55)'
                : 'rgba(17,17,19,0.045)'
          }
          strokeWidth="1"
        />
        <circle
          cx="40"
          cy="620"
          r="240"
          fill="none"
          stroke={
            isDark
              ? 'rgba(255,255,255,0.035)'
              : isSoma
                ? 'rgba(17,17,19,0.05)'
                : 'rgba(17,17,19,0.04)'
          }
          strokeWidth="1"
        />
      </svg>
    </div>
  )
})

AmbientBackground.displayName = 'AmbientBackground'
