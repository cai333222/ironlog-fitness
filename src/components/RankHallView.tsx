import React, { useState } from 'react'
import { Check, Lock, Sparkles, ChevronDown, ChevronUp, Award, Flame } from 'lucide-react'
import type { UserSettings } from '../types/fitness'
import { RANK_TIERS, XP_RULES, type RankStatus } from '../utils/progressionRank'
import { RankEmblem } from './RankEmblem'

interface RankHallViewProps {
  rankStatus: RankStatus
  settings: UserSettings
  onGoToWorkout?: () => void
}

export const RankHallView: React.FC<RankHallViewProps> = ({
  rankStatus,
  settings,
  onGoToWorkout,
}) => {
  const isLight = settings.theme !== 'dark'
  const isSoma = settings.theme === 'soma'
  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'
  const [showRules, setShowRules] = useState(false)

  const { tier, division, breakdown } = rankStatus

  const xpSources = [
    {
      label: '训练与组数',
      xp: breakdown.trainingSessionsXp + breakdown.workingSetsXp,
      sub: `${rankStatus.stats.sessionsCount} 练 · ${rankStatus.stats.totalWorkingSets} 组`,
    },
    {
      label: 'PR 突破',
      xp: breakdown.prBonusXp,
      sub: `${rankStatus.stats.prCount} 次破纪录`,
    },
    {
      label: '饮食与饮水',
      xp: breakdown.nutritionXp + breakdown.hydrationXp,
      sub: `${rankStatus.stats.nutritionDays} 天饮食 · ${rankStatus.stats.proteinHitDays} 天高蛋白`,
    },
    {
      label: '热身与周连击',
      xp: breakdown.warmupBonusXp + breakdown.weeklyStreakXp,
      sub: `${rankStatus.stats.warmupSessions} 次热身 · ${rankStatus.stats.activeWeeks} 活跃周`,
    },
  ]

  return (
    <div className="space-y-4">
      {/* Hero SOMA Smoked-Glass Rank Crest Card */}
      <div
        className={`rounded-[30px] p-5 text-white space-y-4 ${
          isSoma
            ? 'soma-smoke-panel shadow-[0_22px_48px_-16px_rgba(24,20,16,0.34)]'
            : 'bg-[#111113] border border-white/10 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.42)]'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className="relative">
            <RankEmblem tier={tier} division={division} size="lg" />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#E6E482] text-[#151517] text-[10px] font-black tabular-nums shadow-sm whitespace-nowrap">
              Lv.{rankStatus.level}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-white/65">
              <span className="w-1.5 h-1.5 rounded-full soma-dot-glow shrink-0" />
              <span>IRON RANK · {tier.enName}</span>
            </div>
            <div className="flex items-baseline gap-2 mt-1 flex-wrap">
              <h2 className="text-[24px] font-bold tracking-tight leading-none">
                {rankStatus.displayRank}
              </h2>
              <span className="text-xs font-semibold text-[#E6E482]">{tier.title}</span>
            </div>
            <p className="text-[11px] text-white/70 mt-1.5 leading-snug">{tier.tagline}</p>
          </div>
        </div>

        {/* Division Promotion Progress Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] tabular-nums">
            <span className="font-semibold text-white/85">
              总经验 <strong className="text-[#E6E482]">{rankStatus.totalXp.toLocaleString()} XP</strong>
            </span>
            {rankStatus.nextDivisionLabel && (
              <span className="text-white/70">
                距「{rankStatus.nextDivisionLabel}」差{' '}
                <strong className="text-white">{rankStatus.xpToNextDivision} XP</strong>
              </span>
            )}
          </div>
          <div className="h-2 rounded-full bg-white/14 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.max(4, rankStatus.divisionProgressPct)}%`,
                background: 'linear-gradient(90deg, #E6E482 0%, #F4F2B6 100%)',
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-white/55 tabular-nums">
            <span>
              当前等级进度 Lv.{rankStatus.level} ({rankStatus.levelProgressPct}%)
            </span>
            <span>
              成就 {rankStatus.unlockedAchievementsCount}/{rankStatus.achievements.length}
            </span>
          </div>
        </div>

        {/* 4-Pillar XP Source Breakdown */}
        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/12">
          {xpSources.map((src) => (
            <div key={src.label} className="rounded-2xl bg-white/[0.07] px-3 py-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] text-white/65">{src.label}</span>
                <span className="text-xs font-bold text-[#E6E482] tabular-nums">
                  +{src.xp.toLocaleString()}
                </span>
              </div>
              <div className="text-[10px] text-white/55 mt-0.5 truncate tabular-nums">
                {src.sub}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Collapsible XP Earning Rules */}
      <div className="glass-surface rounded-[26px] p-4 space-y-2.5">
        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
            <Sparkles className="w-3.5 h-3.5 text-[#8C8936]" />
            升级与经验值获取规则
          </span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold px-2.5 py-1 rounded-full chip-neutral">
            {showRules ? '收起' : '查看'}
            {showRules ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </button>

        {showRules ? (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {XP_RULES.map((rule) => (
              <div
                key={rule.label}
                className={`rounded-2xl p-2.5 ${isLight ? 'bg-black/[0.03]' : 'bg-white/[0.04]'}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold truncate">{rule.label}</span>
                  <span className="text-[10px] font-extrabold text-[#6F732E] dark:text-[#E6E482] tabular-nums shrink-0">
                    {rule.value}
                  </span>
                </div>
                <p className={`text-[10px] mt-0.5 ${mutedText}`}>{rule.desc}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className={`text-[11px] leading-relaxed ${mutedText}`}>
            每次训练（+120）、每组正式组（+15）、刷新 PR（+80）、完整热身（+35）、每日饮食与蛋白达标（最高 +75）均自动累加 XP 升级段位。
          </p>
        )}
      </div>

      {/* 7-Tier Rank Progression Ladder */}
      <div className="glass-surface rounded-[28px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold">七阶铁馆段位阶梯</h3>
            <p className={`text-[11px] mt-0.5 ${mutedText}`}>
              黑铁 → 青铜 → 白银 → 黄金 → 铂金 → 曜石 → 传奇（每阶含 III / II / I 三小段）
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {RANK_TIERS.map((t, idx) => {
            const isCurrent = idx === rankStatus.tierIndex
            const isUnlocked = idx < rankStatus.tierIndex
            const isLocked = idx > rankStatus.tierIndex
            const subOrder: ('III' | 'II' | 'I')[] = ['III', 'II', 'I']
            const currentSubIdx =
              division === 'III' ? 0 : division === 'II' ? 1 : division === 'I' ? 2 : 2

            return (
              <div
                key={t.id}
                className={`rounded-[22px] p-3 border flex items-center gap-3 transition ${
                  isCurrent
                    ? isLight
                      ? 'bg-[#111113]/[0.05] border-[#111113]/25'
                      : 'bg-white/[0.08] border-[#E6E482]/40'
                    : isLight
                      ? 'bg-white/65 border-black/[0.05]'
                      : 'bg-white/[0.03] border-white/[0.06]'
                }`}
              >
                <RankEmblem
                  tier={t}
                  division={isCurrent ? division : t.id === 'legend' ? '★' : 'I'}
                  size="sm"
                  locked={isLocked}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-xs font-extrabold ${isLocked ? mutedText : ''}`}>
                      {t.name} · {t.title}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#111113] text-[#E6E482] dark:bg-[#E6E482] dark:text-[#111113]">
                        当前 {rankStatus.displayRank}
                      </span>
                    )}
                    {isUnlocked && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6F732E]/14 text-[#575B22] dark:text-[#E6E482]">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                        已跨越
                      </span>
                    )}
                  </div>

                  {/* Sub-division progress pills for current tier */}
                  {isCurrent && t.id !== 'legend' ? (
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {subOrder.map((d, dIdx) => (
                        <span
                          key={d}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                            dIdx < currentSubIdx
                              ? 'bg-[#6F732E] text-white'
                              : dIdx === currentSubIdx
                                ? 'bg-[#111113] text-[#E6E482] dark:bg-white dark:text-[#111113]'
                                : 'chip-neutral opacity-60'
                          }`}
                        >
                          {t.name} {d}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className={`text-[10px] mt-0.5 truncate ${mutedText}`}>{t.tagline}</p>
                  )}
                </div>

                <div className="text-right shrink-0 tabular-nums">
                  <div className={`text-[11px] font-bold ${isLocked ? mutedText : ''}`}>
                    {t.minXp.toLocaleString()}
                    {t.id === 'legend' ? '+' : ''}
                  </div>
                  <div className={`text-[9px] ${mutedText}`}>XP 起步</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 10 Unlockable IronLog Milestone Achievements */}
      <div className="glass-surface rounded-[28px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold inline-flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#8C8936]" />
              铁馆成就勋章
            </h3>
            <p className={`text-[11px] mt-0.5 ${mutedText}`}>
              已解锁 {rankStatus.unlockedAchievementsCount} / {rankStatus.achievements.length} 枚
            </p>
          </div>
          {onGoToWorkout && (
            <button
              type="button"
              onClick={onGoToWorkout}
              className="press-scale pill-ink px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1"
            >
              <Flame className="w-3 h-3 text-[#E6E482]" />
              去刷经验
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {rankStatus.achievements.map((ach) => {
            const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100))
            return (
              <div
                key={ach.id}
                className={`rounded-[22px] p-3 border flex flex-col justify-between gap-2 ${
                  ach.unlocked
                    ? isLight
                      ? 'bg-[#111113] text-white border-[#111113]'
                      : 'bg-white/[0.1] text-white border-[#E6E482]/35'
                    : isLight
                      ? 'bg-white/65 border-black/[0.06]'
                      : 'bg-white/[0.03] border-white/[0.07]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold truncate">{ach.title}</span>
                    {ach.unlocked ? (
                      <span className="w-4 h-4 rounded-full bg-[#E6E482] text-[#151517] flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    ) : (
                      <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                    )}
                  </div>
                  <p
                    className={`text-[10px] leading-snug ${
                      ach.unlocked ? 'text-white/75' : mutedText
                    }`}
                  >
                    {ach.desc}
                  </p>
                </div>

                <div className="space-y-1">
                  <div
                    className={`h-1 rounded-full overflow-hidden ${
                      ach.unlocked
                        ? 'bg-white/20'
                        : isLight
                          ? 'bg-black/[0.07]'
                          : 'bg-white/10'
                    }`}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: ach.unlocked ? '#E6E482' : '#8C8936',
                      }}
                    />
                  </div>
                  <div
                    className={`flex items-center justify-between text-[9px] tabular-nums ${
                      ach.unlocked ? 'text-white/65' : mutedText
                    }`}
                  >
                    <span>
                      {ach.progress.toLocaleString()}/{ach.target.toLocaleString()} {ach.unit}
                    </span>
                    <span className={ach.unlocked ? 'text-[#E6E482] font-bold' : ''}>
                      {ach.unlocked ? '已达成' : ach.xpHint}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
