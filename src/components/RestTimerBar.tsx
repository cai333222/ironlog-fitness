import React, { useEffect, useRef, useState } from 'react'
import { Timer, X, Plus, Minus, Check } from 'lucide-react'

interface RestTimerBarProps {
  targetEndTime: number | null
  totalDurationSec: number
  contextLabel?: string | null
  onAdjust: (deltaSec: number) => void
  onDismiss: () => void
  isLight?: boolean
}

function playFinishChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(784, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.16)
    gain.gain.setValueAtTime(0.16, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
  } catch {
    // Ignore autoplay restrictions
  }
}

export const RestTimerBar: React.FC<RestTimerBarProps> = ({
  targetEndTime,
  totalDurationSec,
  contextLabel,
  onAdjust,
  onDismiss,
}) => {
  const [remainingSec, setRemainingSec] = useState<number>(0)
  const notifiedRef = useRef<number | null>(null)

  useEffect(() => {
    if (!targetEndTime) return
    const tick = () => {
      const diff = Math.ceil((targetEndTime - Date.now()) / 1000)
      setRemainingSec(diff)
      if (diff <= 0 && notifiedRef.current !== targetEndTime) {
        notifiedRef.current = targetEndTime
        playFinishChime()
        if (navigator.vibrate) {
          navigator.vibrate([120, 80, 120])
        }
      }
    }
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [targetEndTime])

  if (!targetEndTime) return null

  const isDone = remainingSec <= 0
  const displaySec = Math.max(0, remainingSec)
  const mins = Math.floor(displaySec / 60)
  const secs = displaySec % 60
  const progress = isDone
    ? 100
    : Math.max(
        0,
        Math.min(100, ((totalDurationSec - displaySec) / Math.max(1, totalDurationSec)) * 100),
      )

  return (
    <div className="fixed left-3.5 right-3.5 bottom-[96px] z-40 max-w-md mx-auto">
      <div
        className={`relative overflow-hidden rounded-full px-3 py-2.5 text-white shadow-[0_16px_40px_-8px_rgba(0,0,0,0.45)] backdrop-blur-2xl border transition-colors animate-soft-pop ${
          isDone
            ? 'bg-[#C83E31]/95 border-white/25'
            : 'bg-[#111113]/92 border-white/15'
        }`}
      >
        {!isDone && (
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/10">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-full bg-white text-[#111113] flex items-center justify-center shrink-0">
              {isDone ? <Check className="w-4 h-4 stroke-[3]" /> : <Timer className="w-4 h-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] text-white/75 tracking-wide leading-tight mb-0.5 truncate">
                {isDone
                  ? 'REST COMPLETE · 准备下一组'
                  : contextLabel || 'REST TIMER · 组间休息'}
              </div>
              <div className="text-[17px] font-bold tabular-nums leading-none">
                {isDone
                  ? '00:00'
                  : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isDone && (
              <>
                <button
                  type="button"
                  onClick={() => onAdjust(-15)}
                  className="press-scale flex items-center gap-0.5 px-2 py-1.5 rounded-full text-[11px] font-semibold bg-white/12 text-white border border-white/15 whitespace-nowrap"
                >
                  <Minus className="w-2.5 h-2.5" />
                  15s
                </button>
                <button
                  type="button"
                  onClick={() => onAdjust(15)}
                  className="press-scale flex items-center gap-0.5 px-2 py-1.5 rounded-full text-[11px] font-semibold bg-white/12 text-white border border-white/15 whitespace-nowrap"
                >
                  <Plus className="w-2.5 h-2.5" />
                  15s
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onDismiss}
              className="press-scale p-1.5 rounded-full bg-white/14 text-white shrink-0"
              aria-label="关闭计时器"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
