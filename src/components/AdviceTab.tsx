import React, { useMemo, useState } from 'react'
import {
  SlidersHorizontal,
  Copy,
  Check,
  ArrowRight,
  ChevronDown,
  X,
  RotateCcw,
  Plus,
} from 'lucide-react'
import type {
  AdviceItem,
  AdviceSeverity,
  Exercise,
  MuscleId,
  TemplateOverride,
  UserSettings,
  WorkoutSession,
  WorkoutTemplate,
} from '../types/fitness'
import { MUSCLE_LIST } from '../data/muscles'
import { buildAICoachPrompt, type TrainingAdviceReport } from '../utils/advisor'
import { computeMuscleRecovery } from '../utils/analytics'
import {
  applyAdjustmentToTemplate,
  buildPlanAdjustmentProposals,
  findBestTargetTemplate,
  getActiveCycleTemplates,
} from '../utils/planAdjuster'

interface AdviceTabProps {
  report: TrainingAdviceReport
  sessions: WorkoutSession[]
  exerciseMap: Map<string, Exercise>
  templates: WorkoutTemplate[]
  templateOverrides: Record<string, TemplateOverride>
  settings: UserSettings
  onApplyTemplateAdjustment: (
    templateId: string,
    exerciseIds: string[],
    defaultSets?: number,
    adjustmentNote?: string,
  ) => void
  onResetTemplateOverride: (templateId: string) => void
  onGoToWorkout: () => void
  onOpenRecovery?: () => void
  onLoadDemo: () => void
}

const SEVERITY_META: Record<AdviceSeverity, { tag: string; dot: string; tagCls: string }> = {
  high: {
    tag: '优先关注',
    dot: 'bg-[#C83E31]',
    tagCls: 'bg-[#C83E31]/12 text-[#C83E31]',
  },
  medium: {
    tag: '容量微调',
    dot: 'bg-zinc-600 dark:bg-zinc-300',
    tagCls: 'chip-neutral',
  },
  positive: {
    tag: '突破时机',
    dot: 'bg-[#111113] dark:bg-white',
    tagCls: 'bg-[#111113] text-white dark:bg-white dark:text-[#111113]',
  },
  info: {
    tag: '习惯提示',
    dot: 'bg-zinc-400',
    tagCls: 'chip-neutral',
  },
}

export const AdviceTab: React.FC<AdviceTabProps> = ({
  report,
  sessions,
  exerciseMap,
  templates,
  templateOverrides,
  settings,
  onApplyTemplateAdjustment,
  onResetTemplateOverride,
  onGoToWorkout,
  onOpenRecovery,
  onLoadDemo,
}) => {
  const isLight = settings.theme !== 'dark'
  const isSoma = settings.theme === 'soma'
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const [showAllAdvice, setShowAllAdvice] = useState(false)
  const [showRecoveryGrid, setShowRecoveryGrid] = useState(false)
  const [planSheetOpen, setPlanSheetOpen] = useState(false)
  const [uncheckedProposalIds, setUncheckedProposalIds] = useState<string[]>([])
  const [singleAdjustItem, setSingleAdjustItem] = useState<AdviceItem | null>(null)
  const [singleTargetTplId, setSingleTargetTplId] = useState<string>('')
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const recovery = useMemo(
    () => computeMuscleRecovery(sessions, exerciseMap),
    [sessions, exerciseMap],
  )

  const avgRecoveryPct = useMemo(() => {
    const vals = MUSCLE_LIST.map((m) => recovery[m.id]?.recoveryPercent ?? 100)
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
  }, [recovery])

  const pushPullLabel =
    report.pushPullDisplayLabel ??
    (report.pushPullRatio === null
      ? '—'
      : report.pushPullRatio > 5
        ? '偏推'
        : `${report.pushPullRatio}:1`)
  const isUpperOnlyCycle = settings.preferredSplit === 'chest_back_shoulders'

  const proposals = useMemo(
    () =>
      buildPlanAdjustmentProposals(
        report.items,
        templates,
        exerciseMap,
        settings,
        new Set(Object.keys(templateOverrides)),
      ),
    [report.items, templates, exerciseMap, settings, templateOverrides],
  )

  const editableProposals = useMemo(
    () => proposals.filter((p) => p.isTemplateEdit),
    [proposals],
  )

  const cycleTemplates = useMemo(
    () => getActiveCycleTemplates(templates, settings),
    [templates, settings],
  )

  const adjustedTemplateEntries = useMemo(
    () =>
      Object.entries(templateOverrides)
        .map(([id, ov]) => ({
          template: templates.find((t) => t.id === id),
          override: ov,
        }))
        .filter((x): x is { template: WorkoutTemplate; override: TemplateOverride } =>
          Boolean(x.template),
        ),
    [templateOverrides, templates],
  )

  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'

  const showToast = (msg: string) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 3200)
  }

  const handleCopyPrompt = async () => {
    const prompt = buildAICoachPrompt(sessions, exerciseMap, settings)
    try {
      await navigator.clipboard.writeText(prompt)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 2500)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = prompt
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 2500)
    }
  }

  const handleApplyBatchAdjustments = () => {
    const selected = editableProposals.filter((p) => !uncheckedProposalIds.includes(p.id))
    if (selected.length === 0) {
      setPlanSheetOpen(false)
      return
    }

    // Group edits per target template so multiple adjustments merge cleanly
    const byTpl = new Map<
      string,
      { add: string[]; prio: string[]; sets?: number; notes: string[] }
    >()
    for (const p of selected) {
      const cur = byTpl.get(p.targetTemplateId) ?? { add: [], prio: [], notes: [] }
      if (p.kind === 'add_exercises' && p.exerciseIds) cur.add.push(...p.exerciseIds)
      if (p.kind === 'prioritize_exercises' && p.exerciseIds) cur.prio.push(...p.exerciseIds)
      if (p.kind === 'reduce_sets' && p.newDefaultSets) cur.sets = p.newDefaultSets
      cur.notes.push(p.changeLabel)
      byTpl.set(p.targetTemplateId, cur)
    }

    let updatedCount = 0
    for (const [tplId, ops] of byTpl.entries()) {
      const tpl = templates.find((t) => t.id === tplId)
      if (!tpl) continue
      const next = applyAdjustmentToTemplate(tpl, {
        addExerciseIds: ops.add,
        prioritizeExerciseIds: ops.prio,
        newDefaultSets: ops.sets,
      })
      onApplyTemplateAdjustment(tplId, next.exerciseIds, next.defaultSets, ops.notes.join('；'))
      updatedCount += 1
    }

    setPlanSheetOpen(false)
    setUncheckedProposalIds([])
    showToast(`已调整 ${updatedCount} 份后续计划，下次开练自动生效（未开启即时训练）`)
  }

  const openSingleAdjust = (item: AdviceItem) => {
    const muscles: MuscleId[] =
      item.relatedMuscles && item.relatedMuscles.length > 0
        ? item.relatedMuscles
        : (item.suggestedExerciseIds ?? [])
            .map((id) => exerciseMap.get(id)?.primaryMuscle)
            .filter((m): m is MuscleId => Boolean(m))
    const best = findBestTargetTemplate(muscles, templates, exerciseMap, settings)
    setSingleAdjustItem(item)
    setSingleTargetTplId(best.id)
  }

  const handleApplySingleAdjust = () => {
    if (!singleAdjustItem) return
    const targetTpl = templates.find((t) => t.id === singleTargetTplId)
    if (!targetTpl) return

    const suggested = (singleAdjustItem.suggestedExerciseIds ?? []).filter((id) =>
      exerciseMap.has(id),
    )
    const missing = suggested.filter((id) => !targetTpl.exerciseIds.includes(id))

    if (missing.length > 0) {
      const next = applyAdjustmentToTemplate(targetTpl, { addExerciseIds: missing })
      const names = missing.map((id) => exerciseMap.get(id)?.name).filter(Boolean).join('、')
      onApplyTemplateAdjustment(
        targetTpl.id,
        next.exerciseIds,
        next.defaultSets,
        `+ 加入 ${names}`,
      )
      showToast(`已将「${names}」加入后续计划「${targetTpl.name}」`)
    } else if (suggested.length > 0) {
      const next = applyAdjustmentToTemplate(targetTpl, {
        prioritizeExerciseIds: [suggested[0]],
      })
      const name = exerciseMap.get(suggested[0])?.name ?? ''
      onApplyTemplateAdjustment(
        targetTpl.id,
        next.exerciseIds,
        next.defaultSets,
        `置顶「${name}」至第 1 位`,
      )
      showToast(`已将「${name}」置顶至「${targetTpl.name}」首位`)
    }

    setSingleAdjustItem(null)
  }

  // Calm empty state for brand new user
  if (sessions.length === 0) {
    return (
      <div className="px-4 pb-32 safe-top space-y-5">
        <div className="pt-2">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
            COACH · 科学诊断
          </p>
          <h1 className="text-[26px] font-black tracking-tight leading-none">个性化训练建议</h1>
        </div>

        <div className="glass-surface rounded-[32px] p-7 text-center flex flex-col items-center">
          <img
            src="/hero-light.jpg"
            alt="智能训练顾问"
            className="w-28 h-28 rounded-[28px] object-cover mb-4 shadow-sm"
          />
          <h2 className="text-base font-extrabold mb-1.5">记录满 1–2 次后开启诊断</h2>
          <p className={`text-xs leading-relaxed max-w-[250px] mb-5 ${mutedText}`}>
            系统会自动监测你的推拉均衡、欠练部位与渐进加重时机，直接为你生成后续计划微调方案
          </p>
          <button
            type="button"
            onClick={onGoToWorkout}
            className="press-scale pill-ink px-6 py-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 mb-3"
          >
            去开始第 1 次训练
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className={`text-xs font-semibold ${mutedText} hover:underline`}
          >
            先载入示例数据体验诊断效果 ›
          </button>
        </div>
      </div>
    )
  }

  const visibleItems = showAllAdvice ? report.items : report.items.slice(0, 3)
  const hiddenCount = Math.max(0, report.items.length - 3)

  return (
    <div className="px-4 pb-32 safe-top space-y-5">
      <div className="pt-2">
        <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-1 ${mutedText}`}>
          COACH · 科学诊断
        </p>
        <h1 className="text-[26px] font-black tracking-tight leading-none">个性化训练建议</h1>
      </div>

      {/* Confirmation Banner after adjusting upcoming plans */}
      {toastMsg && (
        <div className="rounded-[22px] px-4 py-3 bg-[#111113] text-white text-xs font-bold flex items-center justify-between gap-2 shadow-lg animate-soft-pop">
          <span className="flex items-center gap-2 min-w-0">
            <Check className="w-4 h-4 shrink-0 text-[#E05245]" />
            <span className="leading-snug">{toastMsg}</span>
          </span>
          <button
            type="button"
            onClick={onGoToWorkout}
            className="shrink-0 text-[11px] underline underline-offset-2 text-white/85"
          >
            去首页看
          </button>
        </div>
      )}

      {/* Editorial Coach Showcase (SOMA Bronze Photography vs Gallery 3D Toy) */}
      {isSoma ? (
        <div className="relative rounded-[32px] overflow-hidden border border-white/80 shadow-[0_22px_50px_-16px_rgba(24,20,16,0.28)]">
          <img
            src="/hero-soma.jpg"
            alt="SOMA 诊断视图"
            className="absolute inset-0 w-full h-full object-cover object-right-top select-none pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(242,243,247,0.9) 0%, rgba(236,238,243,0.72) 40%, rgba(24,19,16,0.86) 100%)',
            }}
          />
          <div className="relative z-10 p-5 space-y-4">
            <div className="max-w-[78%]">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#151517] text-white mb-2">
                <span className="w-1.5 h-1.5 rounded-full soma-dot-glow" />
                {report.today.isRestDay ? 'REST DAY · 休息日' : 'NEXT CYCLE'}
              </span>
              <h2 className="text-lg font-semibold leading-snug text-[#151517] mb-1">
                {report.today.headline}
              </h2>
              <p className="text-[11px] text-zinc-700 leading-relaxed">
                {report.today.reason}
              </p>
            </div>

            <div className="soma-smoke-panel text-white rounded-[24px] py-3.5 px-2 grid grid-cols-3 divide-x divide-white/15 text-center tabular-nums">
              <div>
                <div className="text-lg font-light">{pushPullLabel}</div>
                <div className="text-[10px] text-white/65 mt-0.5">周期推/拉比</div>
              </div>
              {isUpperOnlyCycle ? (
                <button
                  type="button"
                  onClick={onOpenRecovery}
                  className="text-center active:opacity-75 transition"
                >
                  <div className="text-lg font-light">{avgRecoveryPct}%</div>
                  <div className="text-[10px] text-white/65 mt-0.5">平均恢复 ↗</div>
                </button>
              ) : (
                <div>
                  <div className="text-lg font-light">
                    {report.quadHingeRatio === null
                      ? '—'
                      : report.quadHingeRatio > 5
                        ? '缺后链'
                        : `${report.quadHingeRatio}:1`}
                  </div>
                  <div className="text-[10px] text-white/65 mt-0.5">下肢前/后链</div>
                </div>
              )}
              <div>
                <div className="text-lg font-light text-[#E6E482]">
                  {settings.scheduleMode === 'cycle'
                    ? report.cycleStatus.isRestDay
                      ? '休息'
                      : `${report.cycleStatus.completedTrainDaysInRound}/${report.cycleStatus.trainDaysCount}`
                    : `${report.weeklySessionCount}/${settings.weeklyGoalDays}`}
                </div>
                <div className="text-[10px] text-white/65 mt-0.5">
                  {settings.scheduleMode === 'cycle'
                    ? `${report.cycleStatus.trainDaysCount}练${report.cycleStatus.restDaysCount}休本轮`
                    : '本周频次'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setUncheckedProposalIds([])
                setPlanSheetOpen(true)
              }}
              className="press-scale w-full rounded-full p-1.5 bg-[#E6E482] text-[#151517] shadow-[0_10px_24px_rgba(230,228,130,0.3)] flex items-center justify-between"
            >
              <span className="w-9 h-9 rounded-full bg-[#151517] text-[#E6E482] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold tracking-wide">
                {editableProposals.length > 0
                  ? `按诊断微调后续计划（${editableProposals.length} 项建议）`
                  : '查看后续计划与微调状态'}
              </span>
              <span className="w-9 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="glass-surface rounded-[34px] overflow-hidden">
          <div className="relative bg-[#F3F3F5] dark:bg-[#1B1B1F] pt-4 px-5 pb-12 flex items-center justify-between gap-2 overflow-hidden">
            <div className="relative z-10 max-w-[58%]">
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#111113] text-white mb-2">
                {report.today.isRestDay ? 'REST DAY · 休息日' : 'NEXT CYCLE'}
              </span>
              <h2 className="text-lg font-black leading-snug text-[#111113] dark:text-white mb-1.5">
                {report.today.headline}
              </h2>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {report.today.reason}
              </p>
            </div>
            <img
              src="/hero-light.jpg"
              alt="3D 私教公仔"
              className="w-32 h-32 rounded-[26px] object-cover shrink-0 shadow-sm mix-blend-multiply dark:mix-blend-normal"
            />
          </div>

          <div className="px-4 -mt-8 relative z-10 pb-4">
            <div className="bg-[#111113] text-white rounded-[24px] py-3.5 px-2 grid grid-cols-3 divide-x divide-white/15 text-center shadow-lg mb-3.5 tabular-nums">
              <div>
                <div className="text-base font-black">{pushPullLabel}</div>
                <div className="text-[10px] text-white/60 mt-0.5">周期推/拉比</div>
              </div>
              {isUpperOnlyCycle ? (
                <button
                  type="button"
                  onClick={onOpenRecovery}
                  className="text-center active:opacity-75 transition"
                >
                  <div className="text-base font-black">{avgRecoveryPct}%</div>
                  <div className="text-[10px] text-white/60 mt-0.5">平均恢复 ↗</div>
                </button>
              ) : (
                <div>
                  <div className="text-base font-black">
                    {report.quadHingeRatio === null
                      ? '—'
                      : report.quadHingeRatio > 5
                        ? '缺后链'
                        : `${report.quadHingeRatio}:1`}
                  </div>
                  <div className="text-[10px] text-white/60 mt-0.5">下肢前/后链</div>
                </div>
              )}
              <div>
                <div className="text-base font-black">
                  {settings.scheduleMode === 'cycle'
                    ? report.cycleStatus.isRestDay
                      ? '休息'
                      : `${report.cycleStatus.completedTrainDaysInRound}/${report.cycleStatus.trainDaysCount}`
                    : `${report.weeklySessionCount}/${settings.weeklyGoalDays}`}
                </div>
                <div className="text-[10px] text-white/60 mt-0.5">
                  {settings.scheduleMode === 'cycle'
                    ? `${report.cycleStatus.trainDaysCount}练${report.cycleStatus.restDaysCount}休本轮`
                    : '本周频次'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setUncheckedProposalIds([])
                setPlanSheetOpen(true)
              }}
              className="press-scale pill-ink w-full rounded-full p-1.5 flex items-center justify-between"
            >
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  isLight ? 'bg-white text-[#111113]' : 'bg-[#111113] text-white'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold tracking-wide">
                {editableProposals.length > 0
                  ? `按诊断微调后续计划（${editableProposals.length} 项建议）`
                  : '查看后续计划与微调状态'}
              </span>
              <span className="w-10 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Active Plan Adjustments Summary (if user has already applied tweaks) */}
      {adjustedTemplateEntries.length > 0 && (
        <section className="glass-surface rounded-[24px] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#C83E31]" />
              <h3 className="text-xs font-extrabold">已写入后续计划的微调</h3>
            </div>
            <button
              type="button"
              onClick={onGoToWorkout}
              className={`text-[11px] font-semibold ${mutedText}`}
            >
              去首页查看计划 ›
            </button>
          </div>
          {adjustedTemplateEntries.map(({ template, override }) => (
            <div
              key={template.id}
              className={`rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 ${
                isLight ? 'bg-[#F4F4F6]' : 'bg-white/[0.06]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{template.name}</div>
                <div className={`text-[11px] truncate mt-0.5 ${mutedText}`}>
                  {override.adjustmentNote || `共 ${template.exerciseIds.length} 个动作 · 默认 ${template.defaultSets} 组`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onResetTemplateOverride(template.id)
                  showToast(`已将「${template.name}」恢复为默认编排`)
                }}
                className="press-scale shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full chip-neutral text-[10px] font-bold"
              >
                <RotateCcw className="w-3 h-3" />
                恢复默认
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Focused Top 3 Advice Cards + Expandable Remainder */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold tracking-tight">
            重点关注 ({Math.min(3, report.items.length)}/{report.items.length})
          </h3>
          <span className={`text-[11px] ${mutedText}`}>仅调整后续计划，不强制开练</span>
        </div>

        {visibleItems.map((item) => {
          const meta = SEVERITY_META[item.severity]
          const isOverload = item.category === 'overload'
          const hasExercises = Boolean(item.suggestedExerciseIds && item.suggestedExerciseIds.length > 0)

          return (
            <div key={item.id} className="glass-surface rounded-[26px] p-4">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                  <h4 className="font-bold text-sm leading-snug">{item.title}</h4>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 tabular-nums ${meta.tagCls}`}
                >
                  {item.metricBadge ?? meta.tag}
                </span>
              </div>

              <p className={`text-xs leading-relaxed mb-3 ${mutedText}`}>{item.summary}</p>

              <div
                className={`rounded-2xl p-3 text-xs leading-relaxed ${
                  isLight ? 'bg-[#F4F4F6] text-zinc-800' : 'bg-white/[0.06] text-zinc-200'
                }`}
              >
                <strong className="font-bold">后续调整建议：</strong>
                {item.action}
              </div>

              {hasExercises && (
                <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
                  <div className="flex flex-wrap gap-1.5 min-w-0">
                    {item.suggestedExerciseIds!.map((id) => {
                      const ex = exerciseMap.get(id)
                      if (!ex) return null
                      return (
                        <span key={id} className={`text-[10px] font-medium ${mutedText}`}>
                          #{ex.name}
                        </span>
                      )
                    })}
                  </div>
                  {isOverload ? (
                    <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full chip-neutral">
                      <Check className="w-3 h-3" />
                      下轮自动预填
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openSingleAdjust(item)}
                      className="press-scale inline-flex items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-full pill-ink shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      加入后续计划
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setShowAllAdvice((v) => !v)}
            className="press-scale w-full py-2.5 rounded-full glass-surface text-xs font-bold flex items-center justify-center gap-1"
          >
            {showAllAdvice ? '收起次要建议' : `展开其余 ${hiddenCount} 条细节建议`}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showAllAdvice ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </section>

      {/* High-Visual Muscle Recovery Shortcut + Inline Detail */}
      <section className="glass-surface rounded-[26px] p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowRecoveryGrid((v) => !v)}
            className="flex-1 text-left"
          >
            <h3 className="text-sm font-extrabold tracking-tight">13 块肌群恢复状态</h3>
            <p className={`text-[11px] mt-0.5 ${mutedText}`}>
              {MUSCLE_LIST.filter((m) => recovery[m.id].recoveryPercent >= 85).length}/13 部位已满血可练 · 平均 {avgRecoveryPct}%
            </p>
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenRecovery && (
              <button
                type="button"
                onClick={onOpenRecovery}
                className="press-scale px-3 py-1.5 rounded-full chip-neutral text-[11px] font-bold"
              >
                恢复热力图 ›
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRecoveryGrid((v) => !v)}
              className="p-1.5 rounded-full chip-neutral"
              aria-label="展开恢复明细"
            >
              <ChevronDown
                className={`w-4 h-4 text-zinc-500 transition-transform ${showRecoveryGrid ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {showRecoveryGrid && (
          <div className="grid grid-cols-2 gap-2.5 mt-4 animate-soft-pop">
            {MUSCLE_LIST.map((m) => {
              const rec = recovery[m.id]
              const pct = rec.recoveryPercent
              const fillColor =
                pct >= 85 ? (isLight ? '#111113' : '#FAFAFA') : pct >= 60 ? '#71717A' : '#C83E31'
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl p-3 ${isLight ? 'bg-[#F4F4F6]' : 'bg-white/[0.05]'}`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold">{m.shortName}</span>
                    <span className="tabular-nums font-bold text-[11px]">{pct}%</span>
                  </div>
                  <div className={`h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-zinc-800'}`}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: fillColor }}
                    />
                  </div>
                  <div className={`text-[10px] mt-1.5 ${mutedText}`}>
                    {rec.hoursSinceLast === null ? '已完全恢复' : `${rec.hoursSinceLast} 小时前练过`}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* AI Coach Prompt Export */}
      <section className="glass-surface rounded-[26px] p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xs font-extrabold">AI 深度周期复盘</h3>
          <p className={`text-[11px] mt-0.5 truncate ${mutedText}`}>
            打包近 7 天数据，粘贴给任意 AI
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyPrompt}
          className="press-scale pill-ink shrink-0 px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
        >
          {copiedPrompt ? (
            <>
              <Check className="w-3.5 h-3.5" /> 已复制
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" /> 复制数据
            </>
          )}
        </button>
      </section>

      {/* Batch Plan Adjustment Sheet */}
      {planSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setPlanSheetOpen(false)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[85dvh] flex flex-col glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-base">后续计划调整方案</h3>
                <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                  勾选需要应用的优化项，直接更新到下一轮对应计划，不会立刻开练
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlanSheetOpen(false)}
                className="p-1.5 rounded-full chip-neutral shrink-0"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {proposals.length === 0 ? (
                <div className="rounded-[24px] p-6 text-center glass-surface space-y-2">
                  <div className="font-bold text-sm">当前循环编排很均衡，暂无需改动</div>
                  <p className={`text-xs leading-relaxed ${mutedText}`}>
                    你的「{report.cycleStatus.patternLabel}」动作结构覆盖合理，按原计划稳步渐进即可。
                  </p>
                </div>
              ) : (
                proposals.map((p) => {
                  const checked = !uncheckedProposalIds.includes(p.id)
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (!p.isTemplateEdit) return
                        setUncheckedProposalIds((prev) =>
                          prev.includes(p.id)
                            ? prev.filter((id) => id !== p.id)
                            : [...prev, p.id],
                        )
                      }}
                      className={`rounded-[22px] p-4 glass-surface transition ${
                        p.isTemplateEdit ? 'cursor-pointer' : ''
                      } ${p.isTemplateEdit && !checked ? 'opacity-55' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="min-w-0">
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C83E31]/12 text-[#C83E31] mb-1">
                            {p.targetTemplateName}
                          </span>
                          <h4 className="font-bold text-sm leading-snug">{p.title}</h4>
                        </div>
                        {p.isTemplateEdit ? (
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition ${
                              checked
                                ? isLight
                                  ? 'bg-[#111113] text-white'
                                  : 'bg-white text-[#111113]'
                                : 'chip-neutral'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full chip-neutral shrink-0">
                            自动生效
                          </span>
                        )}
                      </div>

                      <div
                        className={`text-xs font-bold mb-1.5 ${
                          isLight ? 'text-zinc-900' : 'text-zinc-100'
                        }`}
                      >
                        改动：{p.changeLabel}
                      </div>
                      <p className={`text-[11px] leading-relaxed ${mutedText}`}>{p.summary}</p>
                    </div>
                  )
                })
              )}
            </div>

            <div className="p-4 border-t border-black/6 dark:border-white/10 safe-bottom">
              {editableProposals.length > 0 ? (
                <button
                  type="button"
                  onClick={handleApplyBatchAdjustments}
                  disabled={
                    editableProposals.filter((p) => !uncheckedProposalIds.includes(p.id)).length === 0
                  }
                  className="press-scale pill-ink w-full py-3.5 rounded-full text-sm font-bold disabled:opacity-40"
                >
                  应用到后续计划（
                  {editableProposals.filter((p) => !uncheckedProposalIds.includes(p.id)).length} 项）
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPlanSheetOpen(false)}
                  className="press-scale pill-ink w-full py-3.5 rounded-full text-sm font-bold"
                >
                  知道了
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Single Advice Card -> Pick Which Upcoming Plan to Adjust */}
      {singleAdjustItem && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
          onClick={() => setSingleAdjustItem(null)}
        >
          <div
            className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[82dvh] flex flex-col glass-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-bold text-base truncate">调整哪份后续计划？</h3>
                <p className={`text-[11px] mt-0.5 truncate ${mutedText}`}>
                  仅更新该计划编排，下次轮到这一天时自动带上
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSingleAdjustItem(null)}
                className="p-1.5 rounded-full chip-neutral shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Exercises to add/prioritize */}
              <div className="rounded-2xl p-3.5 glass-surface">
                <div className={`text-[11px] font-bold mb-2 ${mutedText}`}>待补充 / 置顶的建议动作</div>
                <div className="flex flex-wrap gap-1.5">
                  {(singleAdjustItem.suggestedExerciseIds ?? []).map((id) => {
                    const ex = exerciseMap.get(id)
                    if (!ex) return null
                    return (
                      <span
                        key={id}
                        className="text-xs font-bold px-3 py-1 rounded-full bg-[#C83E31]/12 text-[#C83E31]"
                      >
                        + {ex.name}
                      </span>
                    )
                  })}
                </div>
              </div>

              {/* Pick Target Upcoming Plan */}
              <div className="space-y-2">
                <div className={`text-xs font-bold ${mutedText}`}>选择目标计划（已自动匹配最合适的一天）</div>
                {[
                  ...cycleTemplates,
                  ...templates.filter((t) => !cycleTemplates.some((c) => c.id === t.id)),
                ].map((tpl) => {
                  const active = singleTargetTplId === tpl.id
                  const suggested = singleAdjustItem.suggestedExerciseIds ?? []
                  const alreadyHasAll =
                    suggested.length > 0 && suggested.every((id) => tpl.exerciseIds.includes(id))
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSingleTargetTplId(tpl.id)}
                      className={`press-scale w-full text-left p-3.5 rounded-[20px] flex items-center justify-between gap-2 transition ${
                        active
                          ? isLight
                            ? 'bg-[#111113] text-white'
                            : 'bg-white text-[#111113]'
                          : 'glass-surface'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{tpl.name}</div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            active
                              ? isLight
                                ? 'text-white/70'
                                : 'text-zinc-600'
                              : mutedText
                          }`}
                        >
                          {alreadyHasAll
                            ? '计划中已包含 → 将把关键动作置顶至第 1 位'
                            : `现有 ${tpl.exerciseIds.length} 个动作 → 将补充到该计划中`}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                          active
                            ? isLight
                              ? 'bg-white text-[#111113]'
                              : 'bg-[#111113] text-white'
                            : 'chip-neutral'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="p-4 border-t border-black/6 dark:border-white/10 safe-bottom">
              <button
                type="button"
                onClick={handleApplySingleAdjust}
                className="press-scale pill-ink w-full py-3.5 rounded-full text-sm font-bold"
              >
                确认写入「{templates.find((t) => t.id === singleTargetTplId)?.name ?? '计划'}」
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
