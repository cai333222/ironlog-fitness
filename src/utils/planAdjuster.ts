import type {
  AdviceItem,
  Exercise,
  MuscleId,
  UserSettings,
  WorkoutTemplate,
} from '../types/fitness'
import { MUSCLES } from '../data/muscles'
import { buildCycleSlots } from './cycle'

export type PlanAdjustmentKind = 'add_exercises' | 'prioritize_exercises' | 'reduce_sets' | 'auto_load'

export interface ProposedPlanAdjustment {
  id: string
  adviceId: string
  kind: PlanAdjustmentKind
  targetTemplateId: string
  targetTemplateName: string
  title: string
  summary: string
  changeLabel: string
  /** Exercise IDs to add or move to front */
  exerciseIds?: string[]
  /** Updated default sets per exercise if reducing/tuning volume */
  newDefaultSets?: number
  /** Whether this adjustment actually modifies a template (vs informational auto-prefill) */
  isTemplateEdit: boolean
}

/** Return the templates that belong to the user's active split/cycle first */
export function getActiveCycleTemplates(
  templates: WorkoutTemplate[],
  settings: UserSettings,
): WorkoutTemplate[] {
  const slots = buildCycleSlots(settings.preferredSplit, settings.cycleRestDays)
  const slotIds = slots.map((s) => s.templateId).filter((id): id is string => Boolean(id))
  const inCycle = slotIds
    .map((id) => templates.find((t) => t.id === id))
    .filter((t): t is WorkoutTemplate => Boolean(t))
  return inCycle.length > 0 ? inCycle : templates.slice(0, 3)
}

/** Pick the single most appropriate upcoming plan template to receive exercises for the given muscles */
export function findBestTargetTemplate(
  muscles: MuscleId[],
  templates: WorkoutTemplate[],
  exerciseMap: Map<string, Exercise>,
  settings: UserSettings,
): WorkoutTemplate {
  const cycleTemplates = getActiveCycleTemplates(templates, settings)
  const pool = cycleTemplates.length > 0 ? cycleTemplates : templates

  const scoreTemplate = (tpl: WorkoutTemplate): number => {
    let score = 0
    for (const exId of tpl.exerciseIds) {
      const ex = exerciseMap.get(exId)
      if (!ex) continue
      if (muscles.includes(ex.primaryMuscle)) score += 4
      else if (muscles.some((m) => MUSCLES[m].region === MUSCLES[ex.primaryMuscle].region)) {
        score += 2
      }
      if (ex.secondaryMuscles.some((s) => muscles.includes(s))) score += 1
    }
    return score
  }

  // First try matching within user's active cycle (e.g. 胸/背/肩)
  let best = pool[0] ?? templates[0]
  let bestScore = -1
  for (const tpl of pool) {
    const sc = scoreTemplate(tpl)
    if (sc > bestScore) {
      bestScore = sc
      best = tpl
    }
  }

  // If zero match inside the active cycle (e.g. legs exercise during chest/back/shoulders),
  // check all templates (e.g. 腿臀日) so leg suggestions land in 腿臀日 instead of 胸日!
  if (bestScore <= 0) {
    for (const tpl of templates) {
      const sc = scoreTemplate(tpl)
      if (sc > bestScore) {
        bestScore = sc
        best = tpl
      }
    }
  }

  return best
}

/**
 * Translate diagnostic AdviceItems into concrete upcoming plan adjustments
 * (never launching an immediate workout — strictly refining future templates).
 */
export function buildPlanAdjustmentProposals(
  items: AdviceItem[],
  templates: WorkoutTemplate[],
  exerciseMap: Map<string, Exercise>,
  settings: UserSettings,
  appliedTemplateIds: Set<string> = new Set(),
): ProposedPlanAdjustment[] {
  const proposals: ProposedPlanAdjustment[] = []
  const seenKeys = new Set<string>()

  for (const item of items) {
    // 1. Progressive overload items -> already auto-prefilled on next session!
    if (item.category === 'overload' && item.suggestedExerciseIds?.length) {
      const ex = exerciseMap.get(item.suggestedExerciseIds[0])
      if (!ex) continue
      const target = findBestTargetTemplate(
        [ex.primaryMuscle],
        templates,
        exerciseMap,
        settings,
      )
      const key = `overload_${ex.id}`
      if (seenKeys.has(key)) continue
      seenKeys.add(key)

      proposals.push({
        id: `adj_${item.id}`,
        adviceId: item.id,
        kind: 'auto_load',
        targetTemplateId: target.id,
        targetTemplateName: target.name,
        title: `下次「${target.name}」自动加重`,
        summary: `${ex.name} 已满足渐进条件，下次打开该计划时重量将自动预填为建议值（${item.metricBadge ?? '小幅加重'}）。`,
        changeLabel: `${ex.name} ${item.metricBadge ?? '自动渐进'}`,
        exerciseIds: [ex.id],
        isTemplateEdit: false,
      })
      continue
    }

    // 2. Over-volume / recovery warning -> suggest trimming default sets on matching upcoming plan
    if (
      (item.id === 'volume_high_warning' || item.id.startsWith('junk_vol_')) &&
      item.relatedMuscles?.length
    ) {
      const target = findBestTargetTemplate(
        item.relatedMuscles,
        templates,
        exerciseMap,
        settings,
      )
      const nextSets = Math.max(3, (target.defaultSets || 4) - 1)
      if (nextSets < (target.defaultSets || 4)) {
        const key = `reduce_${target.id}`
        if (!seenKeys.has(key)) {
          seenKeys.add(key)
          proposals.push({
            id: `adj_${item.id}`,
            adviceId: item.id,
            kind: 'reduce_sets',
            targetTemplateId: target.id,
            targetTemplateName: target.name,
            title: `降低「${target.name}」下轮组数`,
            summary: item.summary,
            changeLabel: `默认每动作 ${target.defaultSets} 组 → ${nextSets} 组`,
            newDefaultSets: nextSets,
            isTemplateEdit: true,
          })
        }
      }
      continue
    }

    // 3. Balance / neglected / low-volume / detail muscles with concrete exercise suggestions
    // Route each suggested exercise by its OWN primary muscle so e.g. calf/leg exercises never mix into shoulder day!
    if (item.suggestedExerciseIds && item.suggestedExerciseIds.length > 0) {
      const groupedByTarget = new Map<string, { target: WorkoutTemplate; missing: string[]; existing: string[] }>()

      for (const exId of item.suggestedExerciseIds) {
        const ex = exerciseMap.get(exId)
        if (!ex) continue
        const target = findBestTargetTemplate(
          [ex.primaryMuscle],
          templates,
          exerciseMap,
          settings,
        )
        const bucket = groupedByTarget.get(target.id) ?? { target, missing: [], existing: [] }
        if (target.exerciseIds.includes(exId)) {
          bucket.existing.push(exId)
        } else {
          bucket.missing.push(exId)
        }
        groupedByTarget.set(target.id, bucket)
      }

      for (const { target, missing, existing } of groupedByTarget.values()) {
        if (missing.length > 0) {
          const toAdd = missing.slice(0, 2)
          const key = `add_${target.id}_${toAdd.join('_')}`
          if (seenKeys.has(key)) continue
          seenKeys.add(key)
          const names = toAdd
            .map((id) => exerciseMap.get(id)?.name)
            .filter(Boolean)
            .join('、')
          proposals.push({
            id: `adj_${item.id}_${target.id}`,
            adviceId: item.id,
            kind: 'add_exercises',
            targetTemplateId: target.id,
            targetTemplateName: target.name,
            title: `补充动作到「${target.name}」`,
            summary: item.action,
            changeLabel: `+ 加入 ${names}`,
            exerciseIds: toAdd,
            isTemplateEdit: true,
          })
        } else if (!appliedTemplateIds.has(target.id)) {
          // Exercises are already in the target plan -> offer prioritizing the key compound to #1 (once)
          const keyExId = existing[0]
          if (keyExId && target.exerciseIds[0] !== keyExId) {
            const exName = exerciseMap.get(keyExId)?.name ?? keyExId
            const key = `prio_${target.id}_${keyExId}`
            if (seenKeys.has(key)) continue
            seenKeys.add(key)
            proposals.push({
              id: `adj_${item.id}_${target.id}`,
              adviceId: item.id,
              kind: 'prioritize_exercises',
              targetTemplateId: target.id,
              targetTemplateName: target.name,
              title: `将薄弱部位提前到「${target.name}」首位`,
              summary: `该动作已在你的计划中，把它调到第 1 位可在体力最充沛时优先刺激薄弱肌群。`,
              changeLabel: `置顶「${exName}」至第 1 位`,
              exerciseIds: [keyExId],
              isTemplateEdit: true,
            })
          }
        }
      }
    }
  }

  return proposals
}

/** Pure helper: compute new exerciseIds + defaultSets when applying an exercise/set adjustment to a template */
export function applyAdjustmentToTemplate(
  tpl: WorkoutTemplate,
  opts: {
    addExerciseIds?: string[]
    prioritizeExerciseIds?: string[]
    newDefaultSets?: number
  },
): { exerciseIds: string[]; defaultSets: number } {
  let nextIds = [...tpl.exerciseIds]

  if (opts.addExerciseIds?.length) {
    for (const id of opts.addExerciseIds) {
      if (!nextIds.includes(id)) {
        nextIds.push(id)
      }
    }
  }

  if (opts.prioritizeExerciseIds?.length) {
    const toFront = opts.prioritizeExerciseIds.filter((id) => nextIds.includes(id))
    const rest = nextIds.filter((id) => !toFront.includes(id))
    nextIds = [...toFront, ...rest]
  }

  return {
    exerciseIds: nextIds,
    defaultSets: opts.newDefaultSets ?? tpl.defaultSets,
  }
}
