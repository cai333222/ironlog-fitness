import type {
  AdviceItem,
  Exercise,
  MuscleId,
  UserSettings,
  WorkoutSession,
  WorkoutTemplate,
} from '../types/fitness'
import { MUSCLES, MUSCLE_LIST } from '../data/muscles'
import { computePeriodOverview, isWorkingSet } from './analytics'
import { computeCycleStatus, type CycleStatus } from './cycle'
import { computeDailyChoiceOptions, type DailyChooserSummary } from './dailyChooser'

export interface TodayRecommendation {
  headline: string
  reason: string
  targetMuscles: MuscleId[]
  suggestedTemplateId: string
  suggestedExerciseIds: string[]
  isRestDay?: boolean
}

export interface TrainingAdviceReport {
  today: TodayRecommendation
  cycleStatus: CycleStatus
  dailyChooser: DailyChooserSummary
  items: AdviceItem[]
  pushPullRatio: number | null
  /** Friendly override text when a pull/push day is simply upcoming in the active cycle (not truly imbalanced) */
  pushPullDisplayLabel: string | null
  quadHingeRatio: number | null
  weeklySetsTotal: number
  weeklySessionCount: number
}

function findBestExercisesForMuscles(
  muscles: MuscleId[],
  exercises: Exercise[],
  perMuscle = 2,
): string[] {
  const picked: string[] = []
  for (const m of muscles) {
    const matching = exercises.filter((e) => e.primaryMuscle === m).slice(0, perMuscle)
    for (const ex of matching) {
      if (!picked.includes(ex.id)) picked.push(ex.id)
    }
  }
  return picked
}

export function generateTrainingAdvice(
  allSessions: WorkoutSession[],
  exercises: Exercise[],
  exerciseMap: Map<string, Exercise>,
  templates: WorkoutTemplate[],
  settings: UserSettings,
  now = Date.now(),
): TrainingAdviceReport {
  const { countSecondaryMuscles: countSecondary, unit, weeklyGoalDays } = settings
  const week = computePeriodOverview(allSessions, exerciseMap, 7, countSecondary, now)
  const twoWeeks = computePeriodOverview(allSessions, exerciseMap, 14, countSecondary, now)
  const cycleStatus = computeCycleStatus(allSessions, exerciseMap, settings, now)
  const dailyChooser = computeDailyChoiceOptions(allSessions, exerciseMap, now)
  const items: AdviceItem[] = []

  // ==================== 1. Today's Best Focus ====================
  let today: TodayRecommendation

  if (settings.scheduleMode === 'flexible') {
    const rec = dailyChooser.recommendedOption
    const recTpl = templates.find((t) => t.id === rec.templateId) ?? templates[0]
    if (dailyChooser.shouldSuggestRest && dailyChooser.restReason) {
      today = {
        headline: '今日建议休整恢复（或轻度活动）',
        reason: dailyChooser.restReason,
        targetMuscles: rec.primaryMuscles.slice(0, 3),
        suggestedTemplateId: recTpl?.id ?? 'tpl_cbs_chest',
        suggestedExerciseIds: recTpl?.exerciseIds ?? findBestExercisesForMuscles(rec.primaryMuscles, exercises, 2),
        isRestDay: true,
      }
      items.push({
        id: 'flexible_rest_pacing',
        category: 'recovery',
        severity: 'medium',
        title: `已连续训练 ${dailyChooser.consecutiveTrainDays} 天，建议安排休息日`,
        summary: dailyChooser.restReason,
        action: `明天满血后推荐优先练「${rec.shortLabel}（${rec.title}）」，如果今天仍想动一动可以只做轻度拉伸或核心激活。`,
        relatedMuscles: rec.primaryMuscles.slice(0, 2),
        metricBadge: `连练 ${dailyChooser.consecutiveTrainDays} 天`,
      })
    } else if (dailyChooser.trainedToday) {
      today = {
        headline: `今天已练「${dailyChooser.todayTrainedLabel}」✓`,
        reason: `下次开练最推荐「${rec.shortLabel}（${rec.title}）」：${rec.advice}`,
        targetMuscles: rec.primaryMuscles.slice(0, 3),
        suggestedTemplateId: recTpl?.id ?? 'tpl_cbs_chest',
        suggestedExerciseIds: recTpl?.exerciseIds ?? findBestExercisesForMuscles(rec.primaryMuscles, exercises, 2),
        isRestDay: false,
      }
    } else {
      today = {
        headline:
          allSessions.length === 0
            ? '自由选今天想练的部位'
            : `今日推荐练「${rec.shortLabel}」· ${rec.title}`,
        reason: rec.advice,
        targetMuscles: rec.primaryMuscles.slice(0, 3),
        suggestedTemplateId: recTpl?.id ?? 'tpl_cbs_chest',
        suggestedExerciseIds: recTpl?.exerciseIds ?? findBestExercisesForMuscles(rec.primaryMuscles, exercises, 2),
        isRestDay: false,
      }
      if (allSessions.length > 0) {
        const recentHistoryText = dailyChooser.recentDays
          .slice(0, 4)
          .map((d) => `${d.label}:${d.summary}`)
          .join(' · ')
        items.push({
          id: 'flexible_today_suggestion',
          category: 'recovery',
          severity: 'info',
          title: `按你近期实际记录，今天最推荐「${rec.shortLabel}」`,
          summary: `近 4 天实际练了：${recentHistoryText}。${rec.advice}`,
          action: `不想练「${rec.shortLabel}」也可以随时在首页切换其他满血部位，系统会实时重算建议。`,
          relatedMuscles: rec.primaryMuscles.slice(0, 3),
          suggestedExerciseIds: recTpl?.exerciseIds.slice(0, 3),
          metricBadge: `${rec.recoveryPct}% 就绪`,
        })
      }
    }
  } else if (settings.scheduleMode === 'cycle' && settings.preferredSplit !== 'free') {
    if (cycleStatus.isRestDay) {
      const nextTpl =
        templates.find((t) => t.id === cycleStatus.nextTrainSlot.templateId) ?? templates[0]
      today = {
        headline: '今日按循环休息 1 天',
        reason: cycleStatus.daySummary,
        targetMuscles: cycleStatus.nextTrainSlot.matchMuscles.slice(0, 3),
        suggestedTemplateId: nextTpl?.id ?? 'tpl_cbs_chest',
        suggestedExerciseIds: nextTpl?.exerciseIds ?? [],
        isRestDay: true,
      }
    } else {
      const targetSlot = cycleStatus.trainedToday
        ? cycleStatus.nextTrainSlot
        : cycleStatus.currentSlot
      const slotTpl =
        templates.find((t) => t.id === targetSlot.templateId) ?? templates[0]
      today = {
        headline: cycleStatus.trainedToday
          ? `今日已完成「${cycleStatus.currentSlot.title}」✓`
          : `今日循环：${slotTpl?.name ?? targetSlot.title}`,
        reason: cycleStatus.daySummary,
        targetMuscles: targetSlot.matchMuscles.slice(0, 3),
        suggestedTemplateId: slotTpl?.id ?? 'tpl_cbs_chest',
        suggestedExerciseIds:
          slotTpl?.exerciseIds ?? findBestExercisesForMuscles(targetSlot.matchMuscles, exercises, 2),
        isRestDay: false,
      }
    }
  } else {
    // Weekly / free mode: rank muscles by recovery + weekly deficit
    const muscleScores = MUSCLE_LIST.map((m) => {
      const stat = week.muscleStats[m.id]
      const deficitRatio = Math.max(0, (m.weeklyMin - stat.effectiveSets) / m.weeklyMin)
      const readyBonus = stat.recoveryPercent >= 85 ? 1.5 : stat.recoveryPercent >= 70 ? 0.8 : -2
      const majorBonus = m.isMajor ? 0.35 : 0
      return {
        muscle: m,
        stat,
        score: deficitRatio * 2 + readyBonus + majorBonus,
      }
    }).sort((a, b) => b.score - a.score)

    const readyMajor = muscleScores.filter((x) => x.stat.recoveryPercent >= 80 && x.muscle.isMajor)
    const topTargets: MuscleId[] = (readyMajor.length >= 2 ? readyMajor : muscleScores)
      .slice(0, 3)
      .map((x) => x.muscle.id)

    let bestTemplate = templates[0]
    let bestTemplateScore = -1
    for (const tpl of templates) {
      let score = 0
      for (const exId of tpl.exerciseIds) {
        const ex = exerciseMap.get(exId)
        if (!ex) continue
        const mStat = week.muscleStats[ex.primaryMuscle]
        if (mStat.recoveryPercent < 65) score -= 2
        else if (topTargets.includes(ex.primaryMuscle)) score += 3
        else if (mStat.effectiveSets < MUSCLES[ex.primaryMuscle].weeklyMin) score += 1.2
      }
      if (score > bestTemplateScore) {
        bestTemplateScore = score
        bestTemplate = tpl
      }
    }

    const targetNames = topTargets.map((id) => MUSCLES[id].name).join('、')
    today =
      allSessions.length === 0
        ? {
            headline: '从「胸日」或「全身高效」开启第一练',
            reason: '记录满 2–3 次训练后，系统会自动分析你的肌群热力图、推拉平衡与加重时机。',
            targetMuscles: ['chest', 'back_lats', 'shoulders_side'],
            suggestedTemplateId: templates[0]?.id ?? 'tpl_cbs_chest',
            suggestedExerciseIds: ['barbell_bench_press', 'lat_pulldown', 'seated_db_shoulder_press'],
          }
        : {
            headline: `今日优先练：${targetNames}`,
            reason: `这几个部位已恢复至 ${Math.min(...topTargets.map((id) => week.muscleStats[id].recoveryPercent))}%+，且近 7 天有效组数缺口最大，推荐直接套用「${bestTemplate?.name ?? '自定义训练'}」。`,
            targetMuscles: topTargets,
            suggestedTemplateId: bestTemplate?.id ?? 'tpl_pull',
            suggestedExerciseIds: findBestExercisesForMuscles(topTargets, exercises, 2),
          }
  }

  // ==================== 2. Progressive Overload Detection ====================
  const allTime = computePeriodOverview(allSessions, exerciseMap, 0, countSecondary, now)
  const overloadCandidates: {
    ex: Exercise
    weight: number
    reps: number
    setsCount: number
    streak: number
  }[] = []

  for (const summary of allTime.exerciseSummaries) {
    if (summary.history.length < 2) continue
    const last = summary.history[summary.history.length - 1]
    const prev = summary.history[summary.history.length - 2]
    if (last.bestWeight <= 0) continue

    const lastWorking = last.sets.filter(isWorkingSet)
    const allSetsHighReps = lastWorking.length >= 3 && lastWorking.every((s) => s.reps >= 12)
    const repeatedSameLoad =
      Math.abs(last.bestWeight - prev.bestWeight) < 0.01 &&
      last.bestReps >= 10 &&
      prev.bestReps >= 10

    if (allSetsHighReps || repeatedSameLoad) {
      overloadCandidates.push({
        ex: summary.exercise,
        weight: last.bestWeight,
        reps: last.bestReps,
        setsCount: lastWorking.length,
        streak: repeatedSameLoad ? 2 : 1,
      })
    }
  }

  overloadCandidates.slice(0, 2).forEach((cand, idx) => {
    const increment =
      cand.ex.equipment === 'barbell' || cand.ex.equipment === 'machine'
        ? unit === 'kg'
          ? 2.5
          : 5
        : unit === 'kg'
          ? 2
          : 5
    const nextWeight = Math.round((cand.weight + increment) * 10) / 10
    items.push({
      id: `overload_${cand.ex.id}_${idx}`,
      category: 'overload',
      severity: 'positive',
      title: `加重时机到了：${cand.ex.name}`,
      summary:
        cand.streak >= 2
          ? `你已连续 2 次以 ${cand.weight}${unit} 稳定完成 ${cand.reps} 次，肌肉已经适应当前负荷。`
          : `上次 ${cand.setsCount} 组全部达到 12 次以上（${cand.weight}${unit}），具备渐进超负荷空间。`,
      action: `下次训练建议提升至 ${nextWeight}${unit}，目标每组完成 8–10 次，保持动作规范。`,
      relatedMuscles: [cand.ex.primaryMuscle],
      suggestedExerciseIds: [cand.ex.id],
      metricBadge: `${cand.weight} → ${nextWeight}${unit}`,
    })
  })

  // ==================== 3. Cycle-Aware Push / Pull & Quad / Hinge Balance ====================
  const isCycleMode = settings.scheduleMode === 'cycle' && settings.preferredSplit !== 'free'
  const isUpperOnlyCycle = settings.preferredSplit === 'chest_back_shoulders'

  const backSlot = cycleStatus.slots.find(
    (s) => s.matchMuscles.includes('back_lats') || s.matchMuscles.includes('back_upper'),
  )
  const chestSlot = cycleStatus.slots.find((s) => s.matchMuscles.includes('chest'))

  const isPullPendingInCycle = Boolean(
    isCycleMode &&
      backSlot &&
      !cycleStatus.isRestDay &&
      (cycleStatus.trainedToday
        ? backSlot.index > cycleStatus.currentSlotIndex
        : backSlot.index >= cycleStatus.completedTrainDaysInRound),
  )
  const isPushPendingInCycle = Boolean(
    isCycleMode &&
      chestSlot &&
      !cycleStatus.isRestDay &&
      (cycleStatus.trainedToday
        ? chestSlot.index > cycleStatus.currentSlotIndex
        : chestSlot.index >= cycleStatus.completedTrainDaysInRound),
  )

  // Inspect session-level push vs pull counts over the last 14 days so mid-cycle timing
  // (e.g. finished Chest Day, Back Day is scheduled next!) never falsely cries "imbalanced!"
  const recent14Sessions = allSessions.filter((s) => s.startedAt >= now - 14 * 24 * 3600 * 1000)
  let pushSessionCount = 0
  let pullSessionCount = 0
  let pushSetsInPushSessions = 0
  let pullSetsInPullSessions = 0
  for (const s of recent14Sessions) {
    let sp = 0
    let sl = 0
    for (const exEntry of s.exercises) {
      const ex = exerciseMap.get(exEntry.exerciseId)
      if (!ex) continue
      const cnt = exEntry.sets.filter(isWorkingSet).length
      if (ex.movementPattern === 'push') sp += cnt
      if (ex.movementPattern === 'pull') sl += cnt
    }
    if (sp >= 4 && sp > sl) {
      pushSessionCount += 1
      pushSetsInPushSessions += sp
    } else if (sl >= 4 && sl > sp) {
      pullSessionCount += 1
      pullSetsInPullSessions += sl
    }
  }

  const rawPushPullRatio =
    twoWeeks.pullSets > 0
      ? Math.round((twoWeeks.pushSets / twoWeeks.pullSets) * 100) / 100
      : twoWeeks.pushSets > 0
        ? 9.9
        : null

  // Check whether Back/Pull has actually been skipped/overdue (> max(10d, 2 full cycles))
  // rather than counting raw sessions (in a Chest -> Back -> Shoulders cycle, Chest + Shoulders
  // naturally create 2 push-leaning sessions per 1 Back session!).
  const backHoursCandidates = [
    week.muscleStats.back_lats.hoursSinceLast,
    week.muscleStats.back_upper.hoursSinceLast,
  ].filter((h): h is number => h !== null)
  const latestBackHours =
    backHoursCandidates.length > 0 ? Math.min(...backHoursCandidates) : null
  const backOverdueHours = Math.max(10, cycleStatus.cycleLength * 2 + 2) * 24
  const isBackOverdue =
    latestBackHours === null
      ? recent14Sessions.length >= cycleStatus.trainDaysCount + 1
      : latestBackHours > backOverdueHours

  const chestHours = week.muscleStats.chest.hoursSinceLast
  const isChestOverdue =
    chestHours === null
      ? recent14Sessions.length >= cycleStatus.trainDaysCount + 1
      : chestHours > backOverdueHours

  // When a Back/Pull day is upcoming in the active cycle AND back has NOT been skipped/overdue,
  // defer the push/pull imbalance verdict fairly until Back Day is actually completed!
  const midCycleWaitingPull = isPullPendingInCycle && !isBackOverdue
  const midCycleWaitingPush = isPushPendingInCycle && !isChestOverdue

  const perSessionPushPullRatio =
    pushSessionCount > 0 && pullSessionCount > 0
      ? Math.round(
          (pushSetsInPushSessions / pushSessionCount / (pullSetsInPullSessions / pullSessionCount)) *
            100,
        ) / 100
      : null

  let pushPullRatio: number | null = rawPushPullRatio
  let pushPullDisplayLabel: string | null = null

  if (midCycleWaitingPull) {
    if (perSessionPushPullRatio !== null) {
      pushPullRatio = perSessionPushPullRatio
    } else {
      pushPullRatio = null
      pushPullDisplayLabel = '待背日'
    }
  } else if (midCycleWaitingPush) {
    if (perSessionPushPullRatio !== null) {
      pushPullRatio = perSessionPushPullRatio
    } else {
      pushPullRatio = null
      pushPullDisplayLabel = '待胸日'
    }
  }

  if (twoWeeks.pushSets + twoWeeks.pullSets >= 8) {
    if (midCycleWaitingPull) {
      // Back/Pull day is simply upcoming in the active cycle — NEVER cry push/pull imbalance prematurely!
      pushPullDisplayLabel = '待背日'
      items.push({
        id: 'balance_waiting_pull_day',
        category: 'balance',
        severity: 'info',
        title: `本轮「${backSlot?.title ?? '背日'}」尚未到时间，暂不判定失衡`,
        summary: `你刚完成推类训练，${backSlot?.title ?? '背日'}排在本轮第 ${
          (backSlot?.index ?? 1) + 1
        } 天，练背时间还没到；等完成本轮背日后，系统会自动按完整周期重新核算推拉比。`,
        action: `按原本的「${cycleStatus.patternLabel}」节奏推进即可，无需额外加练拉类动作。`,
        metricBadge: '待背日核验',
      })
    } else if (midCycleWaitingPush) {
      pushPullDisplayLabel = '待胸日'
    } else if (pushPullRatio !== null && pushPullRatio >= 1.55) {
      items.push({
        id: 'balance_push_heavy',
        category: 'balance',
        severity: 'high',
        title: '完整周期内推类组数明显多于拉类',
        summary:
          perSessionPushPullRatio !== null && midCycleWaitingPull
            ? `即便按单次均量对比，你的推类日均 ${Math.round(pushSetsInPushSessions / pushSessionCount)} 组、背日仅均 ${Math.round(pullSetsInPullSessions / pullSessionCount)} 组（约 ${perSessionPushPullRatio}:1）。`
            : `近 14 天推类动作 ${twoWeeks.pushSets} 组，拉类仅 ${twoWeeks.pullSets} 组（推:拉 ≈ ${pushPullRatio > 5 ? '极高' : `${pushPullRatio}:1`}）。长期推多拉少容易引发圆肩和肩峰不适。`,
        action: '建议在后续「背日 / 肩日」适当增加 1 个划船或绳索面拉，让每轮推拉总组数接近 1:1。',
        relatedMuscles: ['back_lats', 'back_upper', 'shoulders_rear'],
        suggestedExerciseIds: ['seated_cable_row', 'face_pull', 'lat_pulldown'],
        metricBadge: `推:拉 ≈ ${pushPullRatio > 5 ? '偏高' : `${pushPullRatio}:1`}`,
      })
    } else if (pushPullRatio !== null && pushPullRatio <= 0.65) {
      items.push({
        id: 'balance_pull_heavy',
        category: 'balance',
        severity: 'medium',
        title: '拉类组数显著高于推类',
        summary: `近 14 天拉类 ${twoWeeks.pullSets} 组、推类 ${twoWeeks.pushSets} 组。背部很扎实，但胸肌与肩前束刺激相对不足。`,
        action: '建议在后续「胸日」适当增加 2–3 组卧推或夹胸，保持上肢前后侧同步发展。',
        relatedMuscles: ['chest', 'shoulders_front', 'triceps'],
        suggestedExerciseIds: ['barbell_bench_press', 'incline_dumbbell_press'],
        metricBadge: `推 ${twoWeeks.pushSets} vs 拉 ${twoWeeks.pullSets}`,
      })
    } else if (twoWeeks.pushSets >= 8 && twoWeeks.pullSets >= 8) {
      items.push({
        id: 'balance_push_pull_good',
        category: 'balance',
        severity: 'positive',
        title: '上肢推拉结构非常均衡',
        summary: `近期推拉每轮组数配比健康（约 ${pushPullRatio}:1），有利于肩关节稳定与体态挺拔。`,
        action: '继续保持当前推拉配比，逐步在复合动作上追求渐进超负荷。',
        metricBadge: `推:拉 = ${pushPullRatio}:1`,
      })
    }
  }

  const quadHingeRatio =
    twoWeeks.hingeSets > 0
      ? Math.round((twoWeeks.quadSets / twoWeeks.hingeSets) * 100) / 100
      : twoWeeks.quadSets > 0
        ? 9.9
        : null

  if (
    !isUpperOnlyCycle &&
    twoWeeks.quadSets >= 6 &&
    (quadHingeRatio === null || quadHingeRatio >= 1.8)
  ) {
    items.push({
      id: 'balance_leg_posterior',
      category: 'balance',
      severity: 'high',
      title: '下肢后链（腘绳肌/臀部）严重偏弱',
      summary: `近 14 天大腿前侧（股四）完成了 ${twoWeeks.quadSets} 组，但髋铰链/后链（腘绳肌与臀）仅 ${twoWeeks.hingeSets} 组。前后腿力差过大会增加膝关节与拉伤风险。`,
      action: '下次练腿务必加入「罗马尼亚硬拉 (RDL)」与「坐姿腿弯举」，各安排 3–4 组。',
      relatedMuscles: ['hamstrings', 'glutes'],
      suggestedExerciseIds: ['romanian_deadlift', 'seated_leg_curl', 'barbell_hip_thrust'],
      metricBadge: `前侧 ${twoWeeks.quadSets} vs 后链 ${twoWeeks.hingeSets}`,
    })
  }

  // ==================== 4. Muscle Volume & Neglected Muscles ====================
  const lowerBodyIds: MuscleId[] = ['quads', 'hamstrings', 'glutes']
  const relevantMajors = MUSCLE_LIST.filter(
    (m) => m.isMajor && (!isUpperOnlyCycle || !lowerBodyIds.includes(m.id)),
  )

  // In rolling cycle mode, do NOT flag a muscle as "neglected / 0 sets" if its cycle day is simply upcoming and not overdue!
  const overdueHoursThreshold = (cycleStatus.cycleLength + 2) * 24
  const isMuscleScheduledSoonNotOverdue = (mId: MuscleId): boolean => {
    if (!isCycleMode) return false
    const matchingSlot = cycleStatus.slots.find((s) => s.matchMuscles.includes(mId))
    if (!matchingSlot) return false
    const upcomingInRound = cycleStatus.trainedToday
      ? matchingSlot.index > cycleStatus.currentSlotIndex
      : matchingSlot.index >= cycleStatus.completedTrainDaysInRound
    if (!upcomingInRound) return false
    const hoursSince = week.muscleStats[mId].hoursSinceLast
    if (hoursSince === null) return allSessions.length < cycleStatus.trainDaysCount
    return hoursSince <= overdueHoursThreshold
  }

  const neglectedMajors = relevantMajors.filter(
    (m) => week.muscleStats[m.id].effectiveSets === 0 && !isMuscleScheduledSoonNotOverdue(m.id),
  )
  const lowMajors = relevantMajors.filter(
    (m) =>
      week.muscleStats[m.id].effectiveSets > 0 &&
      week.muscleStats[m.id].effectiveSets < m.weeklyMin * 0.65,
  )

  if (neglectedMajors.length > 0 && allSessions.length > 0) {
    const names = neglectedMajors.map((m) => m.name).join('、')
    items.push({
      id: 'volume_neglected_major',
      category: 'volume',
      severity: 'high',
      title: `近 7 天有 ${neglectedMajors.length} 个核心部位尚未轮到`,
      summary: `近 7 天内「${names}」的有效组数为 0。按循环节奏，每个主练大肌群每 4–7 天至少需要 8–10 组基础刺激。`,
      action: `建议下一练优先安排 ${neglectedMajors[0].name} 为主的训练课。`,
      relatedMuscles: neglectedMajors.map((m) => m.id),
      suggestedExerciseIds: findBestExercisesForMuscles(
        neglectedMajors.slice(0, 2).map((m) => m.id),
        exercises,
        2,
      ),
      metricBadge: '0 组 / 7天',
    })
  }

  if (
    isUpperOnlyCycle &&
    allSessions.length >= 2 &&
    lowerBodyIds.every((id) => twoWeeks.muscleStats[id].effectiveSets === 0)
  ) {
    items.push({
      id: 'volume_cbs_optional_legs',
      category: 'balance',
      severity: 'info',
      title: '当前为胸背肩循环（下肢可按需穿插）',
      summary:
        '你目前的 3 练 1 休聚焦在胸、背、肩与手臂，上肢覆盖很密集；如果想兼顾下肢力量或代谢消耗，可偶尔在休息日后插 1 次腿臀。',
      action: '在「全部计划」里随时可以挑「腿臀日」或「下肢与核心日」穿插一次，不影响原有循环。',
      relatedMuscles: ['quads', 'glutes', 'hamstrings'],
      suggestedExerciseIds: ['barbell_squat', 'romanian_deadlift'],
    })
  }

  if (lowMajors.length > 0) {
    const detail = lowMajors
      .map((m) => `${m.shortName}(${week.muscleStats[m.id].effectiveSets}/${m.weeklyMin}组)`)
      .join('、')
    items.push({
      id: 'volume_low_major',
      category: 'volume',
      severity: 'medium',
      title: '部分大肌群本周组数未达增肌起步线',
      summary: `当前进度：${detail}。每周 10–20 有效组通常是增肌收益最高的甜蜜区。`,
      action: '本周剩余训练中，可以为这些部位各补加 1–2 个动作（约 4–6 组）。',
      relatedMuscles: lowMajors.map((m) => m.id),
      suggestedExerciseIds: findBestExercisesForMuscles(
        lowMajors.slice(0, 2).map((m) => m.id),
        exercises,
        1,
      ),
    })
  }

  // Neglected detail muscles (rear delts / calves / core; skip calves in upper-only chest/back/shoulders cycle)
  const detailCandidates: MuscleId[] = isUpperOnlyCycle
    ? ['shoulders_rear', 'core']
    : ['shoulders_rear', 'calves', 'core']
  const forgottenDetails = detailCandidates.filter(
    (id) => twoWeeks.muscleStats[id].effectiveSets < 3,
  )
  if (forgottenDetails.length > 0 && allSessions.length >= 2) {
    const names = forgottenDetails.map((id) => MUSCLES[id].name).join('、')
    items.push({
      id: 'volume_detail_muscles',
      category: 'volume',
      severity: 'info',
      title: `细节肌群容易被忽略：${names}`,
      summary: `近 14 天内「${names}」训练极少。后束决定肩部立体度与体态，核心决定深蹲硬拉上限。`,
      action: '无需单独开课，每次训练结束花 5 分钟做 3 组「绳索面拉」或「悬垂举腿」即可显著改善。',
      relatedMuscles: forgottenDetails,
      suggestedExerciseIds: findBestExercisesForMuscles(forgottenDetails, exercises, 1),
    })
  }

  // Over-volume check (> weeklyMax)
  const overWorked = MUSCLE_LIST.filter(
    (m) => week.muscleStats[m.id].effectiveSets > m.weeklyMax,
  )
  if (overWorked.length > 0) {
    const detail = overWorked
      .map((m) => `${m.name}(${week.muscleStats[m.id].effectiveSets}组)`)
      .join('、')
    items.push({
      id: 'volume_high_warning',
      category: 'recovery',
      severity: 'medium',
      title: '部分肌群本周容量偏高，注意过度疲劳',
      summary: `${detail} 已超过常规周上限。单周组数过高容易产生“垃圾容量”，影响关节和神经系统恢复。`,
      action: '下周该部位可适当减少 20% 组数，或把重点放在提升每组质量与标准度上。',
      relatedMuscles: overWorked.map((m) => m.id),
    })
  }

  // ==================== 5. Single-Session Junk Volume Check ====================
  const recent7Sessions = allSessions.filter((s) => s.startedAt >= now - 7 * 24 * 3600 * 1000)
  for (const s of recent7Sessions) {
    const perMuscle: Partial<Record<MuscleId, number>> = {}
    for (const exEntry of s.exercises) {
      const ex = exerciseMap.get(exEntry.exerciseId)
      if (!ex) continue
      const cnt = exEntry.sets.filter(isWorkingSet).length
      perMuscle[ex.primaryMuscle] = (perMuscle[ex.primaryMuscle] ?? 0) + cnt
    }
    const overloadedEntry = (Object.entries(perMuscle) as [MuscleId, number][]).find(
      ([, cnt]) => cnt > 12,
    )
    if (overloadedEntry) {
      const [mId, cnt] = overloadedEntry
      items.push({
        id: `junk_vol_${s.id}_${mId}`,
        category: 'habit',
        severity: 'info',
        title: `单次训练组数偏集中：${MUSCLES[mId].name} (${cnt} 组)`,
        summary: `你在「${s.name}」中单次对 ${MUSCLES[mId].name} 安排了 ${cnt} 个正式组。研究显示单次单肌群超过 10–12 组后边际增肌收益会明显下降。`,
        action: `若想提高周总量，建议把 ${cnt} 组拆成每周 2 次（每次 6–8 组），每组力量输出会更高。`,
        relatedMuscles: [mId],
      })
      break
    }
  }

  // ==================== 6. Rhythm / Frequency Habit ====================
  if (settings.scheduleMode === 'cycle') {
    if (cycleStatus.isRestDay) {
      items.push({
        id: 'habit_cycle_rest',
        category: 'recovery',
        severity: 'positive',
        title: `本轮 ${cycleStatus.trainDaysCount} 连练完成，今天按计划休息`,
        summary: `近 7 天累计完成 ${week.totalWorkingSets} 个有效正式组，总容量 ${(week.totalVolume / 1000).toFixed(1)} 吨。练 ${cycleStatus.trainDaysCount} 休 ${cycleStatus.restDaysCount} 的休息日对肩袖与中枢神经恢复非常关键。`,
        action: `今晚保证 7–8 小时睡眠与充足蛋白，明天重启新一轮「${cycleStatus.nextTrainSlot.title}」。`,
        metricBadge: `${cycleStatus.trainDaysCount}练${cycleStatus.restDaysCount}休 · 休息日`,
      })
    } else if (allSessions.length > 0) {
      items.push({
        id: 'habit_cycle_progress',
        category: 'habit',
        severity: 'info',
        title: `滚动循环节奏：${cycleStatus.patternLabel}`,
        summary: `当前本轮进度 ${cycleStatus.completedTrainDaysInRound}/${cycleStatus.trainDaysCount} 练，近 7 天累计完成 ${week.totalWorkingSets} 正式组。${cycleStatus.daySummary}。`,
        action: '按循环顺序推进即可，不必纠结固定星期几，忙的时候顺延一天不打乱节奏。',
        metricBadge: `${cycleStatus.completedTrainDaysInRound}/${cycleStatus.trainDaysCount} 本轮`,
      })
    }
  } else if (week.sessionCount >= weeklyGoalDays) {
    items.push({
      id: 'habit_goal_reached',
      category: 'habit',
      severity: 'positive',
      title: `本周已达成 ${week.sessionCount}/${weeklyGoalDays} 次训练目标`,
      summary: `近 7 天累计完成 ${week.totalWorkingSets} 个有效正式组，总容量 ${(week.totalVolume / 1000).toFixed(1)} 吨，保持得非常稳！`,
      action: '确保睡眠 7–8 小时和充足蛋白质摄入（约 1.6–2.0g/kg 体重），肌肉是在休息时生长的。',
      metricBadge: `${week.sessionCount} 练 / 周`,
    })
  } else if (allSessions.length > 0) {
    items.push({
      id: 'habit_keep_going',
      category: 'habit',
      severity: 'info',
      title: `本周训练进度：${week.sessionCount}/${weeklyGoalDays} 次`,
      summary: `距离你的每周 ${weeklyGoalDays} 练目标还差 ${weeklyGoalDays - week.sessionCount} 次，已累计完成 ${week.totalWorkingSets} 正式组。`,
      action: '即使时间紧张，也可以选「全身高效 45 分钟」模板，保持训练节奏不断档。',
      metricBadge: `差 ${weeklyGoalDays - week.sessionCount} 练`,
    })
  }

  return {
    today,
    cycleStatus,
    dailyChooser,
    items,
    pushPullRatio,
    pushPullDisplayLabel,
    quadHingeRatio,
    weeklySetsTotal: week.totalWorkingSets,
    weeklySessionCount: week.sessionCount,
  }
}

/** Builds a clean Chinese prompt summarizing recent logs so user can paste into any AI coach */
export function buildAICoachPrompt(
  allSessions: WorkoutSession[],
  exerciseMap: Map<string, Exercise>,
  settings: UserSettings,
): string {
  const { countSecondaryMuscles: countSecondary, unit } = settings
  const week = computePeriodOverview(allSessions, exerciseMap, 7, countSecondary)
  const cycleStatus = computeCycleStatus(allSessions, exerciseMap, settings)
  const rhythmLine =
    settings.scheduleMode === 'cycle'
      ? `滚动循环：${cycleStatus.trainDaysCount} 练 ${cycleStatus.restDaysCount} 休（${cycleStatus.patternLabel}）`
      : `每周目标：${settings.weeklyGoalDays} 练`
  const muscleLines = MUSCLE_LIST.map((m) => {
    const st = week.muscleStats[m.id]
    return `- ${m.name}：${st.effectiveSets} 组（建议区间 ${m.weeklyMin}-${m.weeklyMax} 组）`
  }).join('\n')

  const topExercises = week.exerciseSummaries
    .slice(0, 10)
    .map(
      (e) =>
        `- ${e.exercise.name}（${MUSCLES[e.exercise.primaryMuscle].name}）：${e.totalWorkingSets} 组，最高重量 ${e.bestWeight}${unit}，预估1RM ${e.best1RM}${unit}`,
    )
    .join('\n')

  return `你是一名资深力量与体能（CSCS）私人教练。以下是我最近 7 天的真实健身训练数据，请帮我做一次专业复盘：

【总览】
- 训练节奏：${rhythmLine}
- 近 7 天训练次数：${week.sessionCount} 次
- 有效正式总组数：${week.totalWorkingSets} 组
- 训练总容量：${week.totalVolume} ${unit}
- 动作结构：推类 ${week.pushSets} 组 / 拉类 ${week.pullSets} 组 / 腿前侧 ${week.quadSets} 组 / 腿后链 ${week.hingeSets} 组

【各肌群近 7 天有效组数】
${muscleLines}

【主要动作表现】
${topExercises || '暂无记录'}

请给我：
1. 近 7 天训练最突出的 2 个亮点与 2 个隐患；
2. 结合我的「${rhythmLine}」节奏，哪些部位组数不够或比例失衡，下一轮该怎么微调动作；
3. 针对我上述动作的重量，给出下一轮渐进超负荷的具体目标建议。`
}
