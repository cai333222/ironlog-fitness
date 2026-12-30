import React, { useState } from 'react'
import { ChevronsRight, ArrowLeft, Check } from 'lucide-react'
import type { PreferredSplit, ScheduleMode } from '../types/fitness'

interface OnboardingFlowProps {
  initialDays: number
  initialSplit: PreferredSplit
  initialScheduleMode?: ScheduleMode
  initialCycleRestDays?: number
  onComplete: (opts: {
    scheduleMode: ScheduleMode
    cycleTrainDays: number
    cycleRestDays: number
    weeklyGoalDays: number
    preferredSplit: PreferredSplit
    withDemo: boolean
  }) => void
}

const SPLIT_OPTIONS: {
  id: PreferredSplit
  title: string
  badge: string
  desc: string
  trainDays: number
}[] = [
  {
    id: 'chest_back_shoulders',
    title: '胸 → 背 → 肩（3 练 1 休）',
    badge: '默认推荐',
    desc: '连练三天（胸+三头 / 背+二头 / 肩立体强化）后休一天，滚动循环不绑死星期几',
    trainDays: 3,
  },
  {
    id: 'ppl',
    title: '三分化 · 推 / 拉 / 腿',
    badge: '全身覆盖',
    desc: '胸肩三头、背二头、腿臀轮流练，上肢与下肢均衡强化',
    trainDays: 3,
  },
  {
    id: 'upper_lower',
    title: '上下肢分化 · 上肢 / 下肢',
    badge: '2 练 1 休',
    desc: '每次 50 分钟搞定半身，恢复节奏轻松好坚持',
    trainDays: 2,
  },
  {
    id: 'fullbody',
    title: '全身高效 45 分钟',
    badge: '省时高效',
    desc: '每次全身黄金复合动作，练一休一即可稳步增肌',
    trainDays: 1,
  },
  {
    id: 'free',
    title: '自由随心练',
    badge: '零束缚',
    desc: '不固定模板，进健身房想练什么直接选动作打卡',
    trainDays: 3,
  },
]

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialDays,
  initialSplit,
  initialScheduleMode = 'cycle',
  initialCycleRestDays = 1,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2>(1)
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>(initialScheduleMode)
  const [cycleRestDays, setCycleRestDays] = useState<number>(initialCycleRestDays)
  const [weeklyGoalDays, setWeeklyGoalDays] = useState<number>(initialDays || 4)
  const [preferredSplit, setPreferredSplit] = useState<PreferredSplit>(
    initialSplit || 'chest_back_shoulders',
  )

  if (step === 1) {
    return (
      <div className="min-h-dvh max-w-md mx-auto px-6 pt-12 pb-10 safe-top safe-bottom flex flex-col justify-between text-[#111113] dark:text-zinc-100">
        {/* Top Editorial Title */}
        <div className="text-center pt-4 animate-soft-pop">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-400 mb-3">
            IRONLOG · 铁馆日志
          </p>
          <h1 className="text-[32px] font-black leading-[1.15] tracking-tight mb-3">
            记录每一次
            <br />
            力量的蜕变
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-[260px] mx-auto leading-relaxed">
            统计动作、组数与训练部位，自动生成下一次的科学训练建议
          </p>
        </div>

        {/* Centered 3D Studio Character (Left-Screen Reference Composition) */}
        <div className="my-4 flex items-center justify-center">
          <div className="relative w-64 h-64 rounded-[44px] overflow-hidden bg-[#F4F4F6] shadow-[0_24px_60px_-20px_rgba(17,17,19,0.22)]">
            <img
              src="/hero-light.jpg"
              alt="铁馆日志 3D 潮流角色"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Bottom Signature Black Pill CTA + Quiet Demo Preview Link */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setStep(2)}
            className="press-scale pill-ink w-full rounded-full p-1.5 flex items-center justify-between"
          >
            <span className="w-12 h-12 rounded-full bg-white text-[#111113] dark:bg-[#111113] dark:text-white flex items-center justify-center shrink-0">
              <ChevronsRight className="w-5 h-5" />
            </span>
            <span className="text-[15px] font-bold tracking-wide">10 秒定好我的计划</span>
            <span className="w-12 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              onComplete({
                scheduleMode: 'cycle',
                cycleTrainDays: 3,
                cycleRestDays: 1,
                weeklyGoalDays: 5,
                preferredSplit: 'chest_back_shoulders',
                withDemo: true,
              })
            }
            className="w-full py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition"
          >
            先用示例数据逛一逛，看看图表效果 ›
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh max-w-md mx-auto px-5 pt-6 pb-8 safe-top safe-bottom flex flex-col justify-between text-[#111113] dark:text-zinc-100 animate-soft-pop">
      <div className="space-y-6">
        {/* Back + Step indicator */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="press-scale w-10 h-10 rounded-full glass-surface flex items-center justify-center"
            aria-label="返回"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-zinc-400 tabular-nums">STEP 2 / 2</span>
          <span className="w-10" aria-hidden="true" />
        </div>

        <div>
          <h2 className="text-2xl font-black tracking-tight mb-1">选一个最顺手的开练方式</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            随时可以在设置里更改，无需纠结
          </p>
        </div>

        {/* Question 1: Schedule Rhythm */}
        <div>
          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2.5">
            1. 你的训练节奏是哪一种？
          </label>
          <div className="grid grid-cols-2 gap-2 mb-2.5">
            <button
              type="button"
              onClick={() => setScheduleMode('cycle')}
              className={`press-scale py-3 px-3 rounded-2xl text-xs font-bold transition ${
                scheduleMode === 'cycle' ? 'pill-ink' : 'glass-surface text-zinc-600 dark:text-zinc-300'
              }`}
            >
              练休滚动循环（如 3 练 1 休）
            </button>
            <button
              type="button"
              onClick={() => setScheduleMode('weekly')}
              className={`press-scale py-3 px-3 rounded-2xl text-xs font-bold transition ${
                scheduleMode === 'weekly' ? 'pill-ink' : 'glass-surface text-zinc-600 dark:text-zinc-300'
              }`}
            >
              固定每周练几天
            </button>
          </div>

          {scheduleMode === 'cycle' ? (
            <div className="grid grid-cols-3 gap-2">
              {[
                { rest: 1, label: '每轮后休 1 天' },
                { rest: 2, label: '每轮后休 2 天' },
                { rest: 0, label: '随精力休息' },
              ].map((opt) => (
                <button
                  key={opt.rest}
                  type="button"
                  onClick={() => setCycleRestDays(opt.rest)}
                  className={`press-scale py-2.5 rounded-2xl text-xs font-bold transition ${
                    cycleRestDays === opt.rest
                      ? 'pill-ink'
                      : 'glass-surface text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {[3, 4, 5, 6].map((d) => {
                const active = weeklyGoalDays === d
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setWeeklyGoalDays(d)}
                    className={`press-scale py-2.5 rounded-2xl text-sm font-black tabular-nums transition ${
                      active ? 'pill-ink' : 'glass-surface text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {d} 天
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Question 2: Preferred Split */}
        <div>
          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2.5">
            2. 你习惯怎么安排训练？
          </label>
          <div className="space-y-2.5">
            {SPLIT_OPTIONS.map((opt) => {
              const active = preferredSplit === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreferredSplit(opt.id)}
                  className={`press-scale w-full text-left p-4 rounded-[24px] transition flex items-start justify-between gap-3 ${
                    active
                      ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113] shadow-lg'
                      : 'glass-surface'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-sm">{opt.title}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          active
                            ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#111113]'
                            : 'chip-neutral'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        active ? 'text-white/75 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      active
                        ? 'bg-white text-[#111113] dark:bg-[#111113] dark:text-white'
                        : 'chip-neutral'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Finish Setup Button */}
      <div className="pt-5">
        <button
          type="button"
          onClick={() => {
            const matched = SPLIT_OPTIONS.find((s) => s.id === preferredSplit)
            onComplete({
              scheduleMode,
              cycleTrainDays: matched?.trainDays ?? 3,
              cycleRestDays,
              weeklyGoalDays,
              preferredSplit,
              withDemo: false,
            })
          }}
          className="press-scale pill-ink w-full rounded-full p-1.5 flex items-center justify-between"
        >
          <span className="w-12 h-12 rounded-full bg-white text-[#111113] dark:bg-[#111113] dark:text-white flex items-center justify-center shrink-0">
            <ChevronsRight className="w-5 h-5" />
          </span>
          <span className="text-[15px] font-bold tracking-wide">完成设置 · 进入首页</span>
          <span className="w-12 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
