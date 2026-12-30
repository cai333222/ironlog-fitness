import React, { useEffect, useRef, useState } from 'react'
import { Play, Pause, Gauge, Loader2, Layers, Dumbbell } from 'lucide-react'
import type { Exercise } from '../types/fitness'
import { getMoveKitMedia } from '../data/movekitMedia'
import { getExerciseAnimationSpec } from '../data/exerciseAnimations'
import { MUSCLES } from '../data/muscles'
import { ExerciseAnimation } from './ExerciseAnimation'

interface ExerciseMediaPlayerProps {
  exercise: Exercise
  isLight?: boolean
  compact?: boolean
}

/**
 * 3D MP4 Exercise Video Player powered by MoveKit preview streams (for local preview),
 * with iOS Safari inline autoplay (`muted` + `playsInline`), 0.5x slow-motion teaching mode,
 * and automatic seamless fallback to our offline 60fps biomechanical SVG animation.
 */
export const ExerciseMediaPlayer: React.FC<ExerciseMediaPlayerProps> = ({
  exercise,
  isLight = true,
  compact = false,
}) => {
  const media = getMoveKitMedia(exercise)
  const spec = getExerciseAnimationSpec(exercise)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const [useOfflineFallback, setUseOfflineFallback] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [slowMo, setSlowMo] = useState(false)

  // Reset state whenever switching exercise
  useEffect(() => {
    setUseOfflineFallback(false)
    setVideoReady(false)
    setVideoError(false)
    setPlaying(true)
  }, [exercise.id])

  // Sync playback rate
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

  // Fallback to 60fps offline biomechanical animation when toggled or offline
  if (useOfflineFallback || videoError) {
    return (
      <div className="space-y-1.5">
        <ExerciseAnimation exercise={exercise} isLight={isLight} compact={compact} />
        {!compact && (
          <div className="flex items-center justify-between px-1 text-[10px] text-zinc-400">
            <span>{videoError ? '当前离线或视频加载失败，已自动切换离线示意图' : '当前为离线骨骼示意图'}</span>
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
        )}
      </div>
    )
  }

  const primaryMuscleName = MUSCLES[exercise.primaryMuscle]?.name ?? ''

  return (
    <div className="space-y-1.5">
      <div
        className={`relative rounded-[24px] overflow-hidden select-none bg-[#EBEDE9] border ${
          isLight ? 'border-black/[0.08]' : 'border-white/12'
        }`}
      >
        {/* Top Overlay Pills */}
        {!compact && (
          <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full glass-smoke-dark text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E05245]" />
              3D 动作示范
            </span>
            <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full glass-smoke-dark text-white/85">
              {spec.tempoLabel}
            </span>
          </div>
        )}

        {/* 3D MP4 Video Element (iOS Safari compatible: autoPlay + loop + muted + playsInline) */}
        <div
          className={`relative w-full flex items-center justify-center bg-[#EBEDE9] ${
            compact ? 'h-44' : 'h-64'
          }`}
          onClick={!compact ? togglePlay : undefined}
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
            <div className="absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[2px]">
              <Loader2 className="w-6 h-6 text-white animate-spin" />
            </div>
          )}
        </div>

        {/* Bottom Controls Overlay */}
        {!compact && (
          <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full glass-smoke-dark text-white">
              <span className="w-2 h-2 rounded-full bg-[#E05245]" />
              主练：{primaryMuscleName}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setUseOfflineFallback(true)
                }}
                className="press-scale inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold glass-smoke-dark text-white/85"
                title="切换离线骨骼示意图"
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
                className={`press-scale inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                  slowMo
                    ? 'bg-white text-[#111113]'
                    : 'glass-smoke-dark text-white'
                }`}
                aria-label="切换慢放"
              >
                <Gauge className="w-3 h-3" />
                {slowMo ? '0.5× 慢放' : '1× 常速'}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  togglePlay()
                }}
                className="press-scale w-7 h-7 rounded-full bg-white text-[#111113] flex items-center justify-center shadow"
                aria-label={playing ? '暂停视频' : '播放视频'}
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-0.5" />}
              </button>
            </div>
          </div>
        )}
      </div>

      {!compact && (
        <div className="flex items-center justify-between px-1 text-[10px] text-zinc-400">
          <span>3D 预览流来自 MoveKit（本地个人体验）</span>
          <span>离线时自动切回骨骼动画</span>
        </div>
      )}
    </div>
  )
}

/** Crisp 3D Studio Thumbnail for Exercise Library & Picker rows */
export const ExerciseThumb: React.FC<{ exercise: Exercise }> = ({ exercise }) => {
  const media = getMoveKitMedia(exercise)
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className="w-12 h-12 rounded-[14px] bg-[#1C1E24] text-zinc-400 flex items-center justify-center shrink-0">
        <Dumbbell className="w-5 h-5" />
      </div>
    )
  }

  return (
    <div className="w-12 h-12 rounded-[14px] overflow-hidden bg-[#EBEDE9] border border-black/8 dark:border-white/10 shrink-0 relative">
      <img
        src={media.posterUrl}
        alt={exercise.name}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  )
}
