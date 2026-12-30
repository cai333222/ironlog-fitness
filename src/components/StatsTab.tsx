import React, { useEffect, useMemo, useState } from 'react'
import { ChevronRight, ChevronDown, X, Trophy, ArrowUpRight, ArrowRight } from 'lucide-react'
import type { Exercise, MuscleId, UserSettings, WorkoutSession } from '../types/fitness'
import { MUSCLES, MUSCLE_LIST, getVolumeStatus } from '../data/muscles'
import { computePeriodOverview, type ExerciseSummary } from '../utils/analytics'
import { MuscleHeatmap, type HeatmapMode } from './MuscleHeatmap'
import { MuscleRecoveryCockpit } from './MuscleRecoveryCockpit'
import { RankHallView } from './RankHallView'
import { ActivityHeatmap } from './ActivityHeatmap'
import { TrendChart } from './TrendChart'
import type { RankStatus } from '../utils/progressionRank'

interface StatsTabProps {
  sessions: WorkoutSession[]
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  settings: UserSettings
  rankStatus: RankStatus
  openRecoverySignal?: number
  openRankSignal?: number
  onToggleSecondary: () => void
  onStartMuscleWorkout: (name: string, exerciseIds: string[]) => void
  onGoToWorkout: () => void
  onLoadDemo: () => void
}

const PERIOD_OPTIONS = [
  { days: 7, label: '7 天' },
  { days: 14, label: '14 天' },
  { days: 30, label: '30 天' },
  { days: 0, label: '全部' },
]

export const StatsTab: React.FC<StatsTabProps> = ({
  sessions,
  exercises,
  exerciseMap,
  settings,
  rankStatus,
  openRecoverySignal = 0,
  openRankSignal = 0,
  onToggleSecondary,
  onStartMuscleWorkout,
  onGoToWorkout,
  onLoadDemo,
}) => {
  const isLight = settings.theme !== 'dark'
  const isSoma = settings.theme === 'soma'
  const [periodDays, setPeriodDays] = useState<number>(7)
  const [subView, setSubView] = useState<'muscles' | 'recovery' | 'rank' | 'activity'>(
    openRankSignal > 0 ? 'rank' : openRecoverySignal > 0 ? 'recovery' : 'muscles',
  )
  const [heatmapMode, setHeatmapMode] = useState<Exclude<HeatmapMode, 'exercise' | 'plan'>>('volume')
  const [showZeroMuscles, setShowZeroMuscles] = useState(false)
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId | null>(null)
  const [selectedExercise, setSelectedExercise] = useState<ExerciseSummary | null>(null)
  const [chartMetric, setChartMetric] = useState<'1rm' | 'volume'>('1rm')

  useEffect(() => {
    if (openRecoverySignal > 0) {
      setSubView('recovery')
      setSelectedMuscle(null)
    }
  }, [openRecoverySignal])

  useEffect(() => {
    if (openRankSignal > 0) {
      setSubView('rank')
      setSelectedMuscle(null)
    }
  }, [openRankSignal])

  const overview = useMemo(
    () => computePeriodOverview(sessions, exerciseMap, periodDays, settings.countSecondaryMuscles),
    [sessions, exerciseMap, periodDays, settings.countSecondaryMuscles],
  )

  const allTimeOverview = useMemo(
    () => computePeriodOverview(sessions, exerciseMap, 0, settings.countSecondaryMuscles),
    [sessions, exerciseMap, settings.countSecondaryMuscles],
  )

  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'
  const effectivePeriodForScale = periodDays === 0 ? 30 : periodDays

  const sortedMuscles = [...MUSCLE_LIST].sort(
    (a, b) => overview.muscleStats[b.id].effectiveSets - overview.muscleStats[a.id].effectiveSets,
  )
  const workedMuscles = sortedMuscles.filter((m) => overview.muscleStats[m.id].effectiveSets > 0)
  const untouchedMuscles = sortedMuscles.filter((m) => overview.muscleStats[m.id].effectiveSets === 0)
  const displayedMuscles =
    showZeroMuscles || workedMuscles.length === 0 ? sortedMuscles : workedMuscles

  const selectedMuscleStat = selectedMuscle ? overview.muscleStats[selectedMuscle] : null
  const selectedMuscleExercises = useMemo(() => {
    if (!selectedMuscle) return []
    return overview.exerciseSummaries.filter(
      (e) =>
        e.exercise.primaryMuscle === selectedMuscle ||
        (settings.countSecondaryMuscles && e.exercise.secondaryMuscles.includes(selectedMuscle)),
    )
  }, [selectedMuscle, overview.exerciseSummaries, settings.countSecondaryMuscles])

  const fullExerciseHistory = useMemo(() => {
    if (!selectedExercise) return null
    return (
      allTimeOverview.exerciseSummaries.find((e) => e.exerciseId === selectedExercise.exerciseId) ??
      selectedExercise
    )
  }, [selectedExercise, allTimeOverview.exerciseSummaries])

  // Render full Rank Hall or Muscle Recovery even when 0 workouts exist yet!
  if (sessions.length === 0 && (subView === 'recovery' || subView === 'rank')) {
    return (
      <div className="px-4 pb-32 safe-top space-y-4">
        <div className="pt-2 flex items-end justify-between gap-2">
          <div>
            <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
              {subView === 'rank' ? 'IRON RANK · 段位体系' : 'RECOVERY · 恢复监测'}
            </p>
            <h1 className="text-[26px] font-black tracking-tight leading-none">
              {subView === 'rank' ? '段位与成长等级' : '肌肉恢复状态'}
            </h1>
          </div>
          <button
            type="button"
            onClick={onGoToWorkout}
            className="press-scale pill-ink px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0"
          >
            去开练
          </button>
        </div>

        <div className="grid grid-cols-4 p-1 rounded-full glass-surface">
          {(
            [
              { id: 'muscles', label: '部位组数' },
              { id: 'recovery', label: '肌肉恢复' },
              { id: 'rank', label: '段位等级' },
              { id: 'activity', label: '打卡动作' },
            ] as const
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setSubView(tabItem.id)}
              className={`press-scale py-2 rounded-full text-[11px] font-bold transition ${
                subView === tabItem.id
                  ? isLight
                    ? 'bg-[#111113] text-white'
                    : 'bg-white text-[#111113]'
                  : mutedText
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        {subView === 'rank' ? (
          <RankHallView
            rankStatus={rankStatus}
            settings={settings}
            onGoToWorkout={onGoToWorkout}
          />
        ) : (
          <MuscleRecoveryCockpit
            muscleStats={overview.muscleStats}
            selectedMuscle={selectedMuscle}
            onSelectMuscle={setSelectedMuscle}
            settings={settings}
          />
        )}
      </div>
    )
  }

  // Calm beginner empty state when zero workouts exist yet
  if (sessions.length === 0) {
    return (
      <div className="px-4 pb-32 safe-top space-y-5">
        <div className="pt-2">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
            ANALYTICS · 数据统计
          </p>
          <h1 className="text-[26px] font-black tracking-tight leading-none">训练与部位分析</h1>
        </div>

        <div className="glass-surface rounded-[32px] p-7 text-center flex flex-col items-center">
          <img
            src="/hero-light.jpg"
            alt="等待第一次记录"
            className="w-28 h-28 rounded-[28px] object-cover mb-4 shadow-sm"
          />
          <h2 className="text-base font-extrabold mb-1.5">还没有训练数据</h2>
          <p className={`text-xs leading-relaxed max-w-[250px] mb-5 ${mutedText}`}>
            完成第 1 次训练后，这里会自动点亮你的人体肌群分布图、16 周打卡日历与 1RM 成长曲线
          </p>
          <button
            type="button"
            onClick={onGoToWorkout}
            className="press-scale pill-ink px-6 py-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 mb-3"
          >
            去完成第 1 次训练
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className={`text-xs font-semibold ${mutedText} hover:underline`}
          >
            先载入示例数据预览图表效果 ›
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 pb-32 safe-top space-y-4">
      {/* Header */}
      <div className="pt-2 flex items-end justify-between gap-2">
        <div>
          <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
            {subView === 'recovery'
              ? 'RECOVERY · 恢复监测'
              : subView === 'rank'
                ? 'IRON RANK · 段位体系'
                : 'ANALYTICS · 数据统计'}
          </p>
          <h1 className="text-[26px] font-black tracking-tight leading-none">
            {subView === 'recovery'
              ? '肌肉恢复状态'
              : subView === 'rank'
                ? '段位与成长等级'
                : '训练与部位分析'}
          </h1>
        </div>
        {subView !== 'recovery' && subView !== 'rank' && (
          <button
            type="button"
            onClick={onToggleSecondary}
            className={`press-scale shrink-0 text-[11px] font-semibold px-3 py-1.5 rounded-full transition ${
              settings.countSecondaryMuscles
                ? isLight
                  ? 'bg-[#111113] text-white'
                  : 'bg-white text-[#111113]'
                : 'chip-neutral'
            }`}
          >
            {settings.countSecondaryMuscles ? '含协同 0.5 组' : '仅计主练部位'}
          </button>
        )}
      </div>

      {/* Clean 4-View Switcher right under header */}
      <div className="grid grid-cols-4 p-1 rounded-full glass-surface">
        {(
          [
            { id: 'muscles', label: '部位组数' },
            { id: 'recovery', label: '肌肉恢复' },
            { id: 'rank', label: '段位等级' },
            { id: 'activity', label: '打卡动作' },
          ] as const
        ).map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setSubView(tabItem.id)}
            className={`press-scale py-2 rounded-full text-[11px] font-bold transition ${
              subView === tabItem.id
                ? isLight
                  ? 'bg-[#111113] text-white'
                  : 'bg-white text-[#111113]'
                : mutedText
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {subView === 'rank' && (
        <RankHallView
          rankStatus={rankStatus}
          settings={settings}
          onGoToWorkout={onGoToWorkout}
        />
      )}

      {subView !== 'recovery' && subView !== 'rank' && (
        <>
          {/* Period Filter Pills */}
          <div className="grid grid-cols-4 p-1 rounded-full chip-neutral">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setPeriodDays(opt.days)}
                className={`press-scale py-1.5 rounded-full text-xs font-bold transition ${
                  periodDays === opt.days
                    ? isLight
                      ? 'bg-[#111113] text-white shadow-sm'
                      : 'bg-white text-[#111113]'
                    : mutedText
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* 3-Column Summary Bar (SOMA Warm Bronze Glass vs Obsidian Ink) */}
          <div
            className={`text-white rounded-[28px] py-4 px-2 grid grid-cols-3 divide-x divide-white/15 text-center tabular-nums ${
              isSoma
                ? 'soma-smoke-panel'
                : 'bg-[#111113] dark:bg-zinc-900 border border-white/10 shadow-[0_18px_40px_-14px_rgba(17,17,19,0.4)]'
            }`}
          >
            <div>
              <div className="text-xl font-black tracking-tight">{overview.sessionCount}</div>
              <div className="text-[11px] text-white/60 mt-0.5">训练次数</div>
            </div>
            <div>
              <div className="text-xl font-black tracking-tight">{overview.totalWorkingSets}</div>
              <div className="text-[11px] text-white/60 mt-0.5">有效正式组</div>
            </div>
            <div>
              <div className="text-xl font-black tracking-tight">
                {overview.totalVolume >= 1000
                  ? `${(overview.totalVolume / 1000).toFixed(1)}t`
                  : `${overview.totalVolume}`}
              </div>
              <div className="text-[11px] text-white/60 mt-0.5">
                总容量 · {overview.activeMuscleCount}/13 部位
              </div>
            </div>
          </div>
        </>
      )}

      {subView === 'recovery' ? (
        <MuscleRecoveryCockpit
          muscleStats={overview.muscleStats}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={setSelectedMuscle}
          settings={settings}
        />
      ) : subView === 'muscles' ? (
        <>
          {/* 3-Mode Muscle Heatmap */}
          <section className="glass-surface rounded-[30px] p-5">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-sm font-extrabold tracking-tight">人体肌群分布图</h2>
              <div className="inline-flex p-0.5 rounded-full chip-neutral">
                {(
                  [
                    { id: 'volume', label: '容量' },
                    { id: 'recovery', label: '恢复' },
                    { id: 'deficit', label: '欠练' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      if (m.id === 'recovery') {
                        setSubView('recovery')
                      } else {
                        setHeatmapMode(m.id)
                      }
                    }}
                    className={`press-scale px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                      heatmapMode === m.id
                        ? isLight
                          ? 'bg-[#111113] text-white'
                          : 'bg-white text-[#111113]'
                        : mutedText
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <MuscleHeatmap
              mode={heatmapMode}
              muscleStats={overview.muscleStats}
              periodDays={effectivePeriodForScale}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={(id) => setSelectedMuscle((prev) => (prev === id ? null : id))}
              isLight={isLight}
            />

            {selectedMuscle && selectedMuscleStat && (
              <div className="mt-4 rounded-[22px] p-4 bg-[#111113] text-white animate-soft-pop">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{MUSCLES[selectedMuscle].name}</span>
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 text-white">
                      {heatmapMode === 'recovery'
                        ? selectedMuscleStat.recoveryPercent >= 85
                          ? '满血待练'
                          : selectedMuscleStat.recoveryPercent >= 60
                            ? '恢复中'
                            : '疲劳修复'
                        : getVolumeStatus(
                            selectedMuscleStat.effectiveSets,
                            MUSCLES[selectedMuscle],
                            effectivePeriodForScale,
                            isLight,
                          ).label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMuscle(null)}
                    className="p-1 rounded-full bg-white/12 text-white/80"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs tabular-nums mb-2.5">
                  <div className="rounded-xl p-2 bg-white/8 text-center">
                    <span className="text-white/55 block text-[10px]">有效组数</span>
                    <strong>{selectedMuscleStat.effectiveSets} 组</strong>
                  </div>
                  <div className="rounded-xl p-2 bg-white/8 text-center">
                    <span className="text-white/55 block text-[10px]">推荐区间</span>
                    <strong>
                      {getVolumeStatus(selectedMuscleStat.effectiveSets, MUSCLES[selectedMuscle], effectivePeriodForScale, isLight).minTarget}–
                      {getVolumeStatus(selectedMuscleStat.effectiveSets, MUSCLES[selectedMuscle], effectivePeriodForScale, isLight).maxTarget}
                    </strong>
                  </div>
                  <div className="rounded-xl p-2 bg-white/8 text-center">
                    <span className="text-white/55 block text-[10px]">当前恢复</span>
                    <strong>{selectedMuscleStat.recoveryPercent}%</strong>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] text-white/70 truncate">
                    {selectedMuscleExercises.length > 0
                      ? `相关：${selectedMuscleExercises.map((e) => `${e.exercise.name}(${e.totalWorkingSets}组)`).join('、')}`
                      : '该时间段暂无此部位正式组'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = exercises
                        .filter((e) => e.primaryMuscle === selectedMuscle)
                        .slice(0, 3)
                        .map((e) => e.id)
                      if (ids.length > 0) {
                        onStartMuscleWorkout(`${MUSCLES[selectedMuscle].name}专项强化`, ids)
                      }
                    }}
                    className="press-scale shrink-0 inline-flex items-center gap-0.5 text-[11px] font-bold px-3 py-1 rounded-full bg-white text-[#111113]"
                  >
                    去练
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Progressive-Disclosure Muscle Volume Progress Bars */}
          <section className="glass-surface rounded-[30px] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-extrabold tracking-tight">已练部位有效组数</h2>
              <span className={`text-[11px] ${mutedText}`}>竖线为增肌起步线</span>
            </div>

            <div className="space-y-3.5">
              {displayedMuscles.map((muscle) => {
                const stat = overview.muscleStats[muscle.id]
                const status = getVolumeStatus(stat.effectiveSets, muscle, effectivePeriodForScale, isLight)
                const barMax = Math.max(status.maxTarget * 1.15, stat.effectiveSets, 1)
                const pct = Math.min(100, (stat.effectiveSets / barMax) * 100)
                const minLinePct = Math.min(95, (status.minTarget / barMax) * 100)

                return (
                  <button
                    key={muscle.id}
                    type="button"
                    onClick={() => setSelectedMuscle(muscle.id)}
                    className="w-full text-left block active:opacity-75 transition"
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{muscle.name}</span>
                        <span className={`text-[10px] ${mutedText}`}>{muscle.regionName}</span>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span
                          className={`text-[10px] font-semibold ${
                            status.level === 'high' ? 'text-[#C83E31]' : mutedText
                          }`}
                        >
                          {status.label}
                        </span>
                        <span className="font-bold">
                          {stat.effectiveSets}
                          <span className={`font-normal ${mutedText}`}>
                            /{status.minTarget}-{status.maxTarget}
                          </span>
                        </span>
                      </div>
                    </div>
                    <div
                      className={`relative h-2 rounded-full overflow-hidden ${
                        isLight ? 'bg-zinc-200/80' : 'bg-zinc-800'
                      }`}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: status.fill }}
                      />
                      <div
                        className={`absolute top-0 bottom-0 w-[1.5px] ${
                          isLight ? 'bg-zinc-900/35' : 'bg-white/40'
                        }`}
                        style={{ left: `${minLinePct}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>

            {untouchedMuscles.length > 0 && workedMuscles.length > 0 && (
              <button
                type="button"
                onClick={() => setShowZeroMuscles((v) => !v)}
                className={`mt-4 w-full py-2 rounded-full chip-neutral text-xs font-semibold flex items-center justify-center gap-1`}
              >
                {showZeroMuscles
                  ? '收起未练部位'
                  : `查看未练部位 (${untouchedMuscles.length})`}
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showZeroMuscles ? 'rotate-180' : ''}`}
                />
              </button>
            )}
          </section>
        </>
      ) : (
        <>
          {/* GitHub-Style 16-Week Consistency Heatmap */}
          <ActivityHeatmap sessions={sessions} unit={settings.unit} isLight={isLight} />

          {/* Exercise Breakdown */}
          <section className="glass-surface rounded-[30px] p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-sm font-extrabold tracking-tight">
                动作表现统计 ({overview.exerciseSummaries.length})
              </h2>
              <span className={`text-[11px] ${mutedText}`}>点击查看成长曲线</span>
            </div>

            {overview.exerciseSummaries.length === 0 ? (
              <p className={`text-xs text-center py-6 ${mutedText}`}>该周期内暂无动作记录</p>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {overview.exerciseSummaries.map((item, idx) => {
                  const primary = MUSCLES[item.exercise.primaryMuscle]
                  return (
                    <button
                      key={item.exerciseId}
                      type="button"
                      onClick={() => setSelectedExercise(item)}
                      className="w-full text-left py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 active:opacity-70 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`text-xs font-bold tabular-nums w-5 shrink-0 ${mutedText}`}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">{item.exercise.name}</div>
                          <div className={`flex items-center gap-1.5 mt-0.5 text-[11px] ${mutedText}`}>
                            <span>{primary.name}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              最高 {item.bestWeight}
                              {settings.unit}
                            </span>
                            {item.best1RM > 0 && (
                              <>
                                <span>·</span>
                                <span className="tabular-nums">1RM≈{item.best1RM}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="text-right tabular-nums">
                          <div className="text-sm font-black">{item.totalWorkingSets} 组</div>
                          <div className={`text-[10px] ${mutedText}`}>{item.totalReps} 次</div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-zinc-400" />
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Exercise Progression Modal */}
      {selectedExercise && fullExerciseHistory && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setSelectedExercise(null)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[85dvh] flex flex-col glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">{fullExerciseHistory.exercise.name}</h3>
                <p className={`text-xs ${mutedText}`}>
                  主练：{MUSCLES[fullExerciseHistory.exercise.primaryMuscle].name}
                  {fullExerciseHistory.exercise.secondaryMuscles.length > 0 &&
                    ` · 辅：${fullExerciseHistory.exercise.secondaryMuscles.map((m) => MUSCLES[m].shortName).join('、')}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExercise(null)}
                className="p-1.5 rounded-full chip-neutral"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 safe-bottom">
              <div className="bg-[#111113] text-white rounded-[22px] py-3.5 px-2 grid grid-cols-3 divide-x divide-white/15 text-center tabular-nums">
                <div>
                  <div className="text-[10px] text-white/55 flex items-center justify-center gap-1">
                    <Trophy className="w-3 h-3" /> 最高重量
                  </div>
                  <div className="text-base font-black mt-0.5">
                    {fullExerciseHistory.bestWeight} {settings.unit}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-white/55">估算 1RM</div>
                  <div className="text-base font-black mt-0.5">
                    {fullExerciseHistory.best1RM} {settings.unit}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-white/55">累计正式组</div>
                  <div className="text-base font-black mt-0.5">
                    {fullExerciseHistory.totalWorkingSets} 组
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] p-4 glass-surface">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold">历史成长曲线</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setChartMetric('1rm')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                        chartMetric === '1rm'
                          ? isLight
                            ? 'bg-[#111113] text-white'
                            : 'bg-white text-[#111113]'
                          : 'chip-neutral'
                      }`}
                    >
                      估算 1RM
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMetric('volume')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                        chartMetric === 'volume'
                          ? isLight
                            ? 'bg-[#111113] text-white'
                            : 'bg-white text-[#111113]'
                          : 'chip-neutral'
                      }`}
                    >
                      单次容量
                    </button>
                  </div>
                </div>

                <TrendChart
                  points={fullExerciseHistory.history.map((h) => ({
                    label: new Date(h.date).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }),
                    value: chartMetric === '1rm' ? h.estimated1RM : h.totalVolume,
                    sublabel: `${h.workingSets} 组 · 最高 ${h.bestWeight}×${h.bestReps}`,
                  }))}
                  unit={settings.unit}
                  isLight={isLight}
                />
              </div>

              <div>
                <h4 className={`text-xs font-bold mb-2 ${mutedText}`}>历史每次表现</h4>
                <div className="space-y-2">
                  {[...fullExerciseHistory.history].reverse().map((h) => (
                    <div key={h.sessionId} className="rounded-2xl p-3 text-xs glass-surface">
                      <div className="flex justify-between font-bold mb-1.5">
                        <span>
                          {new Date(h.date).toLocaleDateString('zh-CN', {
                            month: 'numeric',
                            day: 'numeric',
                          })}
                        </span>
                        <span className={`tabular-nums ${mutedText}`}>
                          {h.workingSets} 组 · 容量 {h.totalVolume}
                          {settings.unit}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 tabular-nums text-[11px]">
                        {h.sets.map((s, idx) => (
                          <span key={s.id} className="px-2 py-0.5 rounded-full chip-neutral font-medium">
                            #{idx + 1} {s.weight}×{s.reps}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
