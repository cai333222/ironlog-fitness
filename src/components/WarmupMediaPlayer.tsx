import React, { useEffect, useRef, useState } from 'react'
import { Play, Pause, Gauge, Loader2, Layers } from 'lucide-react'
import type { WarmupDrill } from '../data/warmups'
import { getWarmupMoveKitMedia } from '../data/movekitMedia'
import { WarmupMotionVisual } from './WarmupMotionVisual'

interface WarmupMediaPlayerProps {
  drill: WarmupDrill
  isLight?: boolean
  compact?: boolean
}

/**
 * 3D MP4 Pre-Workout Warm-up Video Player powered by MoveKit preview streams,
 * with iOS Safari inline autoplay (`muted` + `playsInline`), 0.5x slow-motion teaching mode,
 * and automatic seamless fallback to our offline animated SVG illustration.
 */
export const WarmupMediaPlayer: React.FC<WarmupMediaPlayerProps> = ({
  drill,
  isLight = true,
  compact = false,
}) => {
  const media = getWarmupMoveKitMedia(drill)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const [useOfflineFallback, setUseOfflineFallback] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [slowMo, setSlowMo] = useState(false)

  useEffect(() => {
    setUseOfflineFallback(false)
    setVideoReady(false)
    setVideoError(false)
    setPlaying(true)
  }, [drill.id])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.playbackRate = slowMo ? 0.5 : 1
  }, [slowMo, videoReady])

  const togglePlay = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) {
      v.play().catch(() => {})
      setPlaying(true)
    } else {
      v.pause()
      setPlaying(false)
    }
  }

  if (useOfflineFallback || videoError) {
    return (
      <div className="space-y-1.5">
        <WarmupMotionVisual drill={drill} isLight={isLight} size="card" />
        <div className="flex items-center justify-between px-1 text-[10px] text-zinc-400">
          <span>
            {videoError
              ? '当前离线或视频加载失败，已自动切换离线热身示意图'
              : '当前为离线热身示意图'}
          </span>
          <button
            type="button"
            onClick={() => {
              setVideoError(false)
              setUseOfflineFallback(false)
            }}
            className="font-bold text-zinc-600 dark:text-zinc-300 underline underline-offset-2"
          >
            切换回 3D 视频
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <div
        className={`relative rounded-[22px] overflow-hidden select-none bg-[#EBEDE9] border ${
          isLight ? 'border-black/[0.08]' : 'border-white/12'
        }`}
      >
        {/* Top Overlay Pills */}
        <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full glass-smoke-dark text-white">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                drill.phase === 'activation' ? 'bg-[#E05245]' : 'bg-[#E6E482]'
              }`}
            />
            3D 热身示范
          </span>
          <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full glass-smoke-dark text-white/85">
            {drill.phase === 'mobility' ? '关节活动' : '肌群激活'} · {drill.equipment}
          </span>
        </div>

        {/* 3D MP4 Video Element */}
        <div
          className={`relative w-full flex items-center justify-center bg-[#EBEDE9] ${
            compact ? 'h-48' : 'h-56'
          }`}
          onClick={togglePlay}
        >
          <video
            ref={videoRef}
            key={media.videoUrl}
            src={media.videoUrl}
            poster={media.posterUrl}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onCanPlay={() => {
              setVideoReady(true)
              if (videoRef.current) {
                videoRef.current.playbackRate = slowMo ? 0.5 : 1
                videoRef.current.play().catch(() => {})
              }
            }}
            onError={() => setVideoError(true)}
            className="w-full h-full object-contain"
          />

          {!videoReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-[2px]">
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            </div>
          )}
        </div>

        {/* Bottom Controls Overlay */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full glass-smoke-dark text-white truncate max-w-[140px]">
            {drill.prescription}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setUseOfflineFallback(true)
              }}
              className="press-scale inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold glass-smoke-dark text-white/85"
              title="切换离线示意图"
            >
              <Layers className="w-3 h-3" />
              示意图
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setSlowMo((v) => !v)
              }}
              className={`press-scale inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold transition ${
                slowMo ? 'bg-white text-[#111113]' : 'glass-smoke-dark text-white'
              }`}
              aria-label="切换热身慢放"
            >
              <Gauge className="w-3 h-3" />
              {slowMo ? '0.5×' : '1×'}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                togglePlay()
              }}
              className="press-scale w-7 h-7 rounded-full bg-white text-[#111113] flex items-center justify-center shadow"
              aria-label={playing ? '暂停热身视频' : '播放热身视频'}
            >
              {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-0.5" />}
            </button>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="flex items-center justify-between px-1 text-[10px] text-zinc-400">
          <span>3D 热身预览流来自 MoveKit</span>
          <span>离线时自动切回矢量热身图</span>
        </div>
      )}
    </div>
  )
}

/** Crisp 3D Studio Thumbnail for Warm-up checklist & Library rows, with offline SVG fallback */
export const WarmupThumb: React.FC<{ drill: WarmupDrill; isLight?: boolean }> = ({
  drill,
  isLight = true,
}) => {
  const media = getWarmupMoveKitMedia(drill)
  const [failed, setFailed] = useState(false)

  if (failed) {
    return <WarmupMotionVisual drill={drill} isLight={isLight} size="thumb" />
  }

  return (
    <div className="w-11 h-11 rounded-[14px] overflow-hidden bg-[#EBEDE9] border border-black/8 dark:border-white/10 shrink-0 relative">
      <img
        src={media.posterUrl}
        alt={drill.name}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  )
}
