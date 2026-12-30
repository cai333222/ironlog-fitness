import React, { useMemo, useState } from 'react'
import { Search, X, Plus, Check, Play, Sparkles, AlertTriangle } from 'lucide-react'
import type { Exercise, MuscleId, MuscleRegionId } from '../types/fitness'
import { EQUIPMENT_LABELS, MUSCLES, MUSCLE_REGIONS } from '../data/muscles'
import type { CycleStatus } from '../utils/cycle'
import {
  checkCandidateConflict,
  formatRestCompact,
  getExerciseRestRecommendation,
  recommendComplementaryExercises,
} from '../utils/workoutCoach'
import { ExerciseMediaPlayer, ExerciseThumb } from './ExerciseMediaPlayer'

type RecoveryMap = Record<
  MuscleId,
  { lastTrainedAt: number | null; hoursSinceLast: number | null; hoursRemaining: number; recoveryPercent: number }
>

interface ExercisePickerModalProps {
  open: boolean
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  recoveryMap: RecoveryMap
  cycleStatus?: CycleStatus
  alreadyAddedIds?: string[]
  onSelect: (exercise: Exercise) => void
  onClose: () => void
  onOpenCreateCustom: () => void
  isLight?: boolean
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  open,
  exercises,
  exerciseMap,
  recoveryMap,
  cycleStatus,
  alreadyAddedIds = [],
  onSelect,
  onClose,
  onOpenCreateCustom,
  isLight = true,
}) => {
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState<MuscleRegionId | 'all'>('all')
  const [previewId, setPreviewId] = useState<string | null>(null)

  const recommendations = useMemo(
    () =>
      recommendComplementaryExercises(
        alreadyAddedIds,
        exercises,
        exerciseMap,
        recoveryMap,
        cycleStatus,
        3,
      ),
    [alreadyAddedIds, exercises, exerciseMap, recoveryMap, cycleStatus],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return exercises.filter((ex) => {
      const m = MUSCLES[ex.primaryMuscle]
      if (region !== 'all' && m.region !== region) return false
      if (!q) return true
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.enName.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.regionName.toLowerCase().includes(q)
      )
    })
  }, [exercises, query, region])

  if (!open) return null

  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'
  const showRecommendations = !query.trim() && region === 'all' && recommendations.length > 0

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md mx-auto rounded-t-[32px] flex flex-col max-h-[86dvh] glass-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-2.5 px-4 pb-3 border-b border-black/6 dark:border-white/10">
          <div className="w-10 h-1 rounded-full bg-zinc-400/40 mx-auto mb-3" />
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold">选择训练动作</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenCreateCustom}
                className="press-scale pill-ink flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full"
              >
                <Plus className="w-3.5 h-3.5" />
                自定义
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full chip-neutral"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative mb-2.5">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索动作名或肌群（如：卧推、背阔、后束）"
              className="input-minimal w-full pl-9 pr-3 py-2.5 rounded-full text-sm outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setRegion('all')}
              className={`press-scale shrink-0 px-3.5 py-1 rounded-full text-xs font-bold transition ${
                region === 'all'
                  ? isLight
                    ? 'bg-[#111113] text-white'
                    : 'bg-white text-[#111113]'
                  : 'chip-neutral'
              }`}
            >
              全部 ({exercises.length})
            </button>
            {MUSCLE_REGIONS.map((reg) => (
              <button
                key={reg.id}
                type="button"
                onClick={() => setRegion(reg.id)}
                className={`press-scale shrink-0 px-3.5 py-1 rounded-full text-xs font-bold transition ${
                  region === reg.id
                    ? isLight
                      ? 'bg-[#111113] text-white'
                      : 'bg-white text-[#111113]'
                    : 'chip-neutral'
                }`}
              >
                {reg.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 safe-bottom">
          {/* Contextual Non-Conflicting Exercise Recommendations */}
          {showRecommendations && (
            <div className="rounded-[24px] p-3.5 glass-surface space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                  <Sparkles className="w-3.5 h-3.5 text-[#B5A830]" />
                  智能互补推荐（无冲突）
                </span>
                <span className={`text-[10px] ${mutedText}`}>按当前动作自动匹配</span>
              </div>
              <div className="space-y-1.5">
                {recommendations.map((rec) => {
                  const rest = getExerciseRestRecommendation(rec.exercise)
                  return (
                    <button
                      key={rec.exercise.id}
                      type="button"
                      onClick={() => {
                        onSelect(rec.exercise)
                        onClose()
                      }}
                      className={`press-scale w-full text-left rounded-2xl p-2.5 flex items-center justify-between gap-2.5 transition ${
                        isLight ? 'bg-black/[0.035] hover:bg-black/[0.06]' : 'bg-white/[0.06] hover:bg-white/[0.1]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs truncate">{rec.exercise.name}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E6E482]/45 text-[#4A4814] dark:bg-[#E6E482]/20 dark:text-[#E6E482] shrink-0">
                            {rec.tag}
                          </span>
                          <span className={`text-[10px] tabular-nums shrink-0 ${mutedText}`}>
                            休 {formatRestCompact(rest.seconds)}
                          </span>
                        </div>
                        <p className={`text-[11px] mt-0.5 truncate ${mutedText}`}>{rec.reason}</p>
                      </div>
                      <span className="w-7 h-7 rounded-full pill-ink flex items-center justify-center shrink-0">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className={`py-12 text-center text-sm ${mutedText}`}>
              没有匹配动作，可点右上角「自定义」添加
            </div>
          ) : (
            filtered.map((ex) => {
              const primary = MUSCLES[ex.primaryMuscle]
              const isAdded = alreadyAddedIds.includes(ex.id)
              const isPreview = previewId === ex.id
              const conflict = checkCandidateConflict(ex, alreadyAddedIds, exerciseMap, recoveryMap)
              const rest = getExerciseRestRecommendation(ex)

              return (
                <div key={ex.id} className="rounded-[22px] glass-surface overflow-hidden">
                  <div className="p-3 flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(ex)
                        onClose()
                      }}
                      className="flex-1 text-left min-w-0 press-scale flex items-center gap-3"
                    >
                      <ExerciseThumb exercise={ex} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm truncate">{ex.name}</span>
                          {ex.isCustom && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full chip-neutral shrink-0">
                              自定义
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              isLight ? 'bg-[#111113] text-white' : 'bg-white text-[#111113]'
                            }`}
                          >
                            主: {primary.name}
                          </span>
                          {conflict.conflictTag && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C83E31]/12 text-[#C83E31]">
                              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                              {conflict.conflictTag}
                            </span>
                          )}
                          <span className={`text-[10px] tabular-nums ${mutedText}`}>
                            · {EQUIPMENT_LABELS[ex.equipment]} · 休{formatRestCompact(rest.seconds)}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewId(isPreview ? null : ex.id)}
                        className={`press-scale w-8 h-8 rounded-full flex items-center justify-center transition ${
                          isPreview
                            ? isLight
                              ? 'bg-[#111113] text-white'
                              : 'bg-white text-[#111113]'
                            : 'chip-neutral'
                        }`}
                        aria-label="预览动作动画"
                        title="预览动作动画"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelect(ex)
                          onClose()
                        }}
                        className={`press-scale w-8 h-8 rounded-full flex items-center justify-center ${
                          isAdded
                            ? isLight
                              ? 'bg-[#111113] text-white'
                              : 'bg-white text-[#111113]'
                            : 'chip-neutral'
                        }`}
                        aria-label="添加动作"
                      >
                        {isAdded ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isPreview && (
                    <div className="px-3.5 pb-3.5 animate-soft-pop">
                      <ExerciseMediaPlayer exercise={ex} isLight={isLight} compact />
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
