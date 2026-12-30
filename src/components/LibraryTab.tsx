import React, { useMemo, useState } from 'react'
import { Search, Plus, Settings, ChevronRight, X, Trash2, Play, Flame } from 'lucide-react'
import type { Exercise, MuscleRegionId, UserSettings } from '../types/fitness'
import { EQUIPMENT_LABELS, MUSCLES, MUSCLE_REGIONS } from '../data/muscles'
import {
  WARMUP_CATEGORIES,
  WARMUP_DRILLS,
  type WarmupCategory,
  type WarmupDrill,
} from '../data/warmups'
import { MuscleHeatmap } from './MuscleHeatmap'
import { ExerciseMediaPlayer, ExerciseThumb } from './ExerciseMediaPlayer'
import { WarmupMediaPlayer, WarmupThumb } from './WarmupMediaPlayer'

interface LibraryTabProps {
  exercises: Exercise[]
  settings: UserSettings
  onOpenCreate: () => void
  onDeleteCustom: (id: string) => void
  onOpenSettings: () => void
}

export const LibraryTab: React.FC<LibraryTabProps> = ({
  exercises,
  settings,
  onOpenCreate,
  onDeleteCustom,
  onOpenSettings,
}) => {
  const isLight = settings.theme !== 'dark'
  const [libSection, setLibSection] = useState<'strength' | 'warmup'>('strength')
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState<MuscleRegionId | 'all'>('all')
  const [warmupCategory, setWarmupCategory] = useState<WarmupCategory | 'all'>('all')
  const [detailEx, setDetailEx] = useState<Exercise | null>(null)
  const [detailTab, setDetailTab] = useState<'anim' | 'muscle'>('anim')
  const [detailWarmup, setDetailWarmup] = useState<WarmupDrill | null>(null)
  const [detailWarmupTab, setDetailWarmupTab] = useState<'anim' | 'muscle'>('anim')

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
        EQUIPMENT_LABELS[ex.equipment].includes(q)
      )
    })
  }, [exercises, query, region])

  const filteredWarmups = useMemo(() => {
    const q = query.trim().toLowerCase()
    return WARMUP_DRILLS.filter((d) => {
      if (warmupCategory !== 'all' && d.category !== warmupCategory) return false
      if (!q) return true
      return (
        d.name.toLowerCase().includes(q) ||
        d.enName.toLowerCase().includes(q) ||
        d.focusArea.toLowerCase().includes(q) ||
        d.categoryLabel.includes(q) ||
        d.equipment.includes(q)
      )
    })
  }, [query, warmupCategory])

  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'

  return (
    <div className="px-4 pb-32 safe-top space-y-4">
      {/* Header */}
      <div className="pt-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
            LIBRARY · {exercises.length} 力量 + {WARMUP_DRILLS.length} 热身
          </p>
          <h1 className="text-[26px] font-black tracking-tight leading-none">动作与肌群图鉴</h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCreate}
            className="press-scale pill-ink shrink-0 whitespace-nowrap flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            新增
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="press-scale shrink-0 w-9 h-9 rounded-full glass-surface flex items-center justify-center"
            aria-label="设置与备份"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Section Switcher: Strength Exercises vs Pre-Workout Warm-ups */}
      <div className="grid grid-cols-2 p-1 rounded-full glass-surface">
        <button
          type="button"
          onClick={() => setLibSection('strength')}
          className={`press-scale py-2 rounded-full text-xs font-bold transition ${
            libSection === 'strength'
              ? isLight
                ? 'bg-[#111113] text-white'
                : 'bg-white text-[#111113]'
              : mutedText
          }`}
        >
          力量动作 ({exercises.length})
        </button>
        <button
          type="button"
          onClick={() => setLibSection('warmup')}
          className={`press-scale py-2 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1 transition ${
            libSection === 'warmup'
              ? isLight
                ? 'bg-[#111113] text-white'
                : 'bg-white text-[#111113]'
              : mutedText
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          练前热身 ({WARMUP_DRILLS.length})
        </button>
      </div>

      {/* Reference-style Clean Mist Search Pill */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            libSection === 'strength'
              ? '搜索动作名称、肌群或器械...'
              : '搜索热身动作、肩袖、胸椎或下肢...'
          }
          className="input-minimal w-full pl-10 pr-4 py-3 rounded-full text-sm outline-none"
        />
      </div>

      {/* Monochrome Category Pills */}
      {libSection === 'strength' ? (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setRegion('all')}
            className={`press-scale shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition ${
              region === 'all'
                ? isLight
                  ? 'bg-[#111113] text-white'
                  : 'bg-white text-[#111113]'
                : 'chip-neutral'
            }`}
          >
            全部
          </button>
          {MUSCLE_REGIONS.map((reg) => (
            <button
              key={reg.id}
              type="button"
              onClick={() => setRegion(reg.id)}
              className={`press-scale shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition ${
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
      ) : (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setWarmupCategory('all')}
            className={`press-scale shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition ${
              warmupCategory === 'all'
                ? isLight
                  ? 'bg-[#111113] text-white'
                  : 'bg-white text-[#111113]'
                : 'chip-neutral'
            }`}
          >
            全部热身
          </button>
          {WARMUP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setWarmupCategory(cat.id)}
              className={`press-scale shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition ${
                warmupCategory === cat.id
                  ? isLight
                    ? 'bg-[#111113] text-white'
                    : 'bg-white text-[#111113]'
                  : 'chip-neutral'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Cards List */}
      {libSection === 'strength' ? (
        <div className="space-y-2.5">
          {filtered.map((ex) => {
          const primary = MUSCLES[ex.primaryMuscle]
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                setDetailTab('anim')
                setDetailEx(ex)
              }}
              className="press-scale w-full text-left p-3 rounded-[24px] glass-surface flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <ExerciseThumb exercise={ex} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm truncate">{ex.name}</span>
                    {ex.isCustom && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full chip-neutral shrink-0">
                        自定义
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        isLight ? 'bg-[#111113] text-white' : 'bg-white text-[#111113]'
                      }`}
                    >
                      主: {primary.name}
                    </span>
                    {ex.secondaryMuscles.slice(0, 2).map((sec) => (
                      <span
                        key={sec}
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full chip-neutral"
                      >
                        辅: {MUSCLES[sec].shortName}
                      </span>
                    ))}
                    <span className={`text-[10px] ${mutedText}`}>
                      · {EQUIPMENT_LABELS[ex.equipment]}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-1 rounded-full chip-neutral">
                  <Play className="w-2.5 h-2.5 fill-current" />
                  3D
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </div>
            </button>
          )
        })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredWarmups.map((drill) => (
            <button
              key={drill.id}
              type="button"
              onClick={() => {
                setDetailWarmupTab('anim')
                setDetailWarmup(drill)
              }}
              className="press-scale w-full text-left p-3 rounded-[24px] glass-surface flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <WarmupThumb drill={drill} isLight={isLight} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm truncate">{drill.name}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full chip-neutral shrink-0">
                      {drill.categoryLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        drill.phase === 'activation'
                          ? 'bg-[#C83E31]/10 text-[#C83E31]'
                          : isLight
                            ? 'bg-[#6F732E]/12 text-[#575B22]'
                            : 'bg-[#E6E482]/15 text-[#E6E482]'
                      }`}
                    >
                      {drill.focusArea}
                    </span>
                    <span className={`text-[10px] font-medium tabular-nums ${mutedText}`}>
                      {drill.prescription} · {drill.equipment}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-1 rounded-full chip-neutral">
                  <Play className="w-2.5 h-2.5 fill-current" />
                  3D
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Warm-up Detail Bottom Sheet */}
      {detailWarmup && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setDetailWarmup(null)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[86dvh] flex flex-col glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="font-bold text-base truncate">{detailWarmup.name}</h3>
                <p className={`text-xs truncate ${mutedText}`}>
                  {detailWarmup.enName} · {detailWarmup.equipment}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailWarmup(null)}
                className="p-1.5 rounded-full chip-neutral shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 safe-bottom">
              <div className="grid grid-cols-2 p-1 rounded-full chip-neutral">
                <button
                  type="button"
                  onClick={() => setDetailWarmupTab('anim')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                    detailWarmupTab === 'anim'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  3D 视频示范
                </button>
                <button
                  type="button"
                  onClick={() => setDetailWarmupTab('muscle')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                    detailWarmupTab === 'muscle'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  预热目标肌群
                </button>
              </div>

              {detailWarmupTab === 'anim' ? (
                <WarmupMediaPlayer drill={detailWarmup} isLight={isLight} />
              ) : (
                <div className="rounded-[26px] p-4 glass-surface">
                  <MuscleHeatmap
                    mode="plan"
                    primaryMuscles={detailWarmup.targetMuscles}
                    secondaryMuscles={[]}
                    compact
                    isLight={isLight}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl p-3.5 bg-[#111113] text-white">
                  <div className="text-[10px] text-white/60 font-semibold mb-1">
                    推荐组次 / 时长
                  </div>
                  <div className="text-sm font-bold tabular-nums">
                    {detailWarmup.prescription} · {detailWarmup.durationSec}s
                  </div>
                </div>
                <div className="rounded-2xl p-3.5 glass-surface">
                  <div className={`text-[10px] font-semibold mb-1 ${mutedText}`}>
                    重点预热部位
                  </div>
                  <div className="text-sm font-bold truncate">
                    {detailWarmup.targetMuscles.map((id) => MUSCLES[id].shortName).join(' · ')}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl p-4 glass-surface">
                <h4 className={`text-xs font-bold mb-2 ${mutedText}`}>动作要点</h4>
                <ul className="space-y-2 text-xs leading-relaxed">
                  {detailWarmup.cues.map((cue, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-bold tabular-nums">0{idx + 1}</span>
                      <span>{cue}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Exercise Detail Bottom Sheet */}
      {detailEx && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setDetailEx(null)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[86dvh] flex flex-col glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">{detailEx.name}</h3>
                <p className={`text-xs ${mutedText}`}>
                  {detailEx.enName} · {EQUIPMENT_LABELS[detailEx.equipment]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailEx(null)}
                className="p-1.5 rounded-full chip-neutral"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 safe-bottom">
              {/* Toggle: Live Biomechanical Animation vs Muscle Anatomy */}
              <div className="grid grid-cols-2 p-1 rounded-full chip-neutral">
                <button
                  type="button"
                  onClick={() => setDetailTab('anim')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                    detailTab === 'anim'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  动作示范动画
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('muscle')}
                  className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                    detailTab === 'muscle'
                      ? isLight
                        ? 'bg-[#111113] text-white'
                        : 'bg-white text-[#111113]'
                      : mutedText
                  }`}
                >
                  目标肌群图
                </button>
              </div>

              {detailTab === 'anim' ? (
                <ExerciseMediaPlayer exercise={detailEx} isLight={isLight} />
              ) : (
                <div className="rounded-[26px] p-4 glass-surface">
                  <MuscleHeatmap
                    mode="exercise"
                    primaryMuscle={detailEx.primaryMuscle}
                    secondaryMuscles={detailEx.secondaryMuscles}
                    compact
                    isLight={isLight}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl p-3.5 bg-[#111113] text-white">
                  <div className="text-[10px] text-white/60 font-semibold mb-1 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#D94A3D]" />
                    主要目标肌群
                  </div>
                  <div className="text-sm font-bold">{MUSCLES[detailEx.primaryMuscle].name}</div>
                </div>
                <div className="rounded-2xl p-3.5 glass-surface">
                  <div className={`text-[10px] font-semibold mb-1 inline-flex items-center gap-1.5 ${mutedText}`}>
                    {detailEx.secondaryMuscles.length > 0 && (
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: isLight ? '#DF958D' : '#8D423B' }}
                      />
                    )}
                    协同辅助肌群
                  </div>
                  <div className="text-sm font-bold">
                    {detailEx.secondaryMuscles.length > 0
                      ? detailEx.secondaryMuscles.map((id) => MUSCLES[id].shortName).join('、')
                      : '孤立动作'}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl p-4 glass-surface">
                <h4 className={`text-xs font-bold mb-2 ${mutedText}`}>动作要点</h4>
                <ul className="space-y-2 text-xs leading-relaxed">
                  {detailEx.cues.map((cue, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-bold tabular-nums">0{idx + 1}</span>
                      <span>{cue}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {detailEx.isCustom && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteCustom(detailEx.id)
                    setDetailEx(null)
                  }}
                  className="press-scale w-full py-3 rounded-full bg-[#C83E31]/10 text-[#C83E31] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除该自定义动作
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
