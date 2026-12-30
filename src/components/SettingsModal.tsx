import React, { useRef, useState } from 'react'
import {
  X,
  Download,
  Upload,
  FileSpreadsheet,
  Smartphone,
  Sun,
  Moon,
  Trash2,
  RotateCcw,
  Check,
} from 'lucide-react'
import type { AppState, Exercise, UserSettings } from '../types/fitness'
import {
  downloadTextFile,
  exportBackupJSON,
  exportSessionsCSV,
  parseBackupJSON,
} from '../utils/storage'

interface SettingsModalProps {
  open: boolean
  state: AppState
  exerciseMap: Map<string, Exercise>
  onClose: () => void
  onUpdateSettings: (patch: Partial<UserSettings>) => void
  onImportState: (next: AppState) => void
  onLoadDemo: () => void
  onClearDemo: () => void
  onReplayOnboarding: () => void
  hasDemoData: boolean
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  state,
  exerciseMap,
  onClose,
  onUpdateSettings,
  onImportState,
  onLoadDemo,
  onClearDemo,
  onReplayOnboarding,
  hasDemoData,
}) => {
  const fileRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  if (!open) return null

  const { settings } = state
  const isLight = settings.theme !== 'dark'
  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'
  const activePill = isLight ? 'bg-[#111113] text-white' : 'bg-white text-[#111113]'

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true

  const notify = (msg: string) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(null), 2600)
  }

  const handleExportJSON = () => {
    const json = exportBackupJSON(state)
    const date = new Date().toISOString().slice(0, 10)
    downloadTextFile(`ironlog-backup-${date}.json`, json, 'application/json')
    notify('已导出 JSON 备份文件')
  }

  const handleExportCSV = () => {
    const csv = exportSessionsCSV(state.sessions, exerciseMap, settings.unit)
    const date = new Date().toISOString().slice(0, 10)
    downloadTextFile(`ironlog-workouts-${date}.csv`, csv, 'text/csv;charset=utf-8')
    notify('已导出 CSV 表格文件')
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const parsed = parseBackupJSON(text)
    if (!parsed) {
      notify('导入失败：文件格式无效')
      return
    }
    onImportState(parsed)
    notify(`成功恢复 ${parsed.sessions.length} 条训练记录`)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[88dvh] flex flex-col glass-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between">
          <h3 className="font-bold text-base">设置与数据管理</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full chip-neutral"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 safe-bottom">
          {feedback && (
            <div className="rounded-2xl px-4 py-2.5 bg-[#111113] text-white text-xs font-bold flex items-center gap-2 animate-soft-pop">
              <Check className="w-4 h-4 shrink-0" />
              {feedback}
            </div>
          )}

          {/* iPhone Install Guide */}
          <div className="rounded-[24px] p-4 bg-[#111113] text-white">
            <div className="flex items-center gap-2 text-sm font-bold mb-1.5">
              <Smartphone className="w-4 h-4" />
              {isStandalone ? '已作为 iPhone 独立 App 运行' : '安装到 iPhone 主屏幕'}
            </div>
            {isStandalone ? (
              <p className="text-xs text-white/70 leading-relaxed">
                当前处于全屏离线 App 模式，所有训练数据安全保存在你的手机本地。
              </p>
            ) : (
              <ol className="text-xs text-white/75 space-y-1 list-decimal list-inside leading-relaxed">
                <li>用 iPhone 自带 Safari 浏览器打开本网址</li>
                <li>点击底部工具栏中间的「分享」按钮</li>
                <li>向下滑动选择「添加到主屏幕」</li>
                <li>点「添加」，桌面出现专属图标即可全屏离线使用</li>
              </ol>
            )}
          </div>

          {/* Preferences */}
          <div className="rounded-[24px] p-4 space-y-3.5 glass-surface">
            <div className="space-y-2">
              <span className="text-sm font-semibold block">界面风格版本</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'soma', label: 'SOMA 质感', icon: null },
                    { id: 'light', label: '画廊白', icon: 'sun' },
                    { id: 'dark', label: '曜石黑', icon: 'moon' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className={`press-scale flex items-center justify-center gap-1 py-2 px-2 rounded-full text-xs font-bold transition ${
                      settings.theme === t.id ? activePill : 'chip-neutral'
                    }`}
                  >
                    {t.id === 'soma' && (
                      <span className="w-2 h-2 rounded-full bg-[#E5E382] shrink-0" />
                    )}
                    {t.icon === 'sun' && <Sun className="w-3.5 h-3.5 shrink-0" />}
                    {t.icon === 'moon' && <Moon className="w-3.5 h-3.5 shrink-0" />}
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">重量单位</span>
              <div className="flex gap-1.5">
                {(['kg', 'lb'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onUpdateSettings({ unit: u })}
                    className={`press-scale px-3.5 py-1 rounded-full text-xs font-bold ${
                      settings.unit === u ? activePill : 'chip-neutral'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">组间休息模式</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ smartRestTimer: true })}
                    className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold ${
                      settings.smartRestTimer !== false ? activePill : 'chip-neutral'
                    }`}
                  >
                    按动作智能匹配
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ smartRestTimer: false })}
                    className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold ${
                      settings.smartRestTimer === false ? activePill : 'chip-neutral'
                    }`}
                  >
                    固定时长
                  </button>
                </div>
              </div>
              {settings.smartRestTimer !== false ? (
                <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                  深蹲/硬拉 3m · 大重量复合 2m30s · 哑铃/器械复合 90s–2m · 孤立/核心 60s · 热身 45s
                </p>
              ) : (
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${mutedText}`}>固定倒计时</span>
                  <div className="flex gap-1">
                    {[60, 90, 120, 150].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onUpdateSettings({ defaultRestSeconds: sec })}
                        className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                          settings.defaultRestSeconds === sec ? activePill : 'chip-neutral'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-black/6 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">训练节奏模式</span>
                <div className="flex gap-1">
                  {(
                    [
                      { id: 'flexible', label: '自由选练' },
                      { id: 'cycle', label: '滚动循环' },
                      { id: 'weekly', label: '按周几练' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onUpdateSettings({ scheduleMode: m.id })}
                      className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold ${
                        settings.scheduleMode === m.id ? activePill : 'chip-neutral'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {settings.scheduleMode === 'flexible' ? (
                <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                  每天打开首页自行选择想练的部位（胸 / 背 / 肩 / 腿 / 推 / 拉 / 上肢 / 全身），系统会根据你实际练过什么与恢复进度动态给出建议。
                </p>
              ) : settings.scheduleMode === 'cycle' ? (
                <>
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold block">循环分化顺序</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'chest_back_shoulders', label: '胸 → 背 → 肩', days: 3 },
                          { id: 'ppl', label: '推 → 拉 → 腿', days: 3 },
                          { id: 'upper_lower', label: '上肢 → 下肢', days: 2 },
                          { id: 'fullbody', label: '全身高效循环', days: 1 },
                        ] as const
                      ).map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              preferredSplit: sp.id,
                              cycleTrainDays: sp.days,
                            })
                          }
                          className={`press-scale py-1.5 px-2.5 rounded-full text-xs font-bold ${
                            settings.preferredSplit === sp.id ? activePill : 'chip-neutral'
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">每轮后休息</span>
                    <div className="flex gap-1">
                      {[1, 2, 0].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onUpdateSettings({ cycleRestDays: r })}
                          className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                            settings.cycleRestDays === r ? activePill : 'chip-neutral'
                          }`}
                        >
                          {r === 0 ? '不固定' : `休 ${r} 天`}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">每周目标练几天</span>
                  <div className="flex gap-1">
                    {[3, 4, 5, 6].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onUpdateSettings({ weeklyGoalDays: d })}
                        className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                          settings.weeklyGoalDays === d ? activePill : 'chip-neutral'
                        }`}
                      >
                        {d}天
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Automatic Progression Rules */}
          <div className="rounded-[24px] p-4 space-y-3.5 glass-surface">
            <div>
              <h4 className={`text-xs font-bold ${mutedText}`}>自动渐进超负荷规则</h4>
              <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                开练时自动按上次成绩推算今日建议重量与次数
              </p>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">渐进模式</span>
              <div className="flex gap-1">
                {(
                  [
                    { id: 'double', label: '双渐进' },
                    { id: 'linear', label: '线性加重' },
                    { id: 'off', label: '关闭' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdateSettings({ progressionMode: mode.id })}
                    className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold ${
                      settings.progressionMode === mode.id ? activePill : 'chip-neutral'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {settings.progressionMode !== 'off' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">目标次数区间</span>
                <div className="flex gap-1">
                  {[
                    { min: 6, max: 10, label: '6–10次' },
                    { min: 8, max: 12, label: '8–12次' },
                    { min: 10, max: 15, label: '10–15次' },
                  ].map((r) => {
                    const active = settings.targetRepMin === r.min && settings.targetRepMax === r.max
                    return (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ targetRepMin: r.min, targetRepMax: r.max })
                        }
                        className={`press-scale px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                          active ? activePill : 'chip-neutral'
                        }`}
                      >
                        {r.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Data Export / Import */}
          <div className="rounded-[24px] p-4 space-y-2.5 glass-surface">
            <h4 className={`text-xs font-bold mb-1 ${mutedText}`}>本地数据备份与迁移</h4>
            <button
              type="button"
              onClick={handleExportJSON}
              className="press-scale pill-ink w-full py-2.5 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              导出完整 JSON 备份
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="press-scale w-full py-2.5 px-3 rounded-full chip-neutral text-xs font-bold flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4" />
              导出 Excel / Numbers 表格 (CSV)
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="press-scale w-full py-2.5 px-3 rounded-full chip-neutral text-xs font-bold flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              从 JSON 备份恢复数据
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {/* Demo Data & Onboarding */}
          <div className="rounded-[24px] p-4 space-y-2 glass-surface">
            <h4 className={`text-xs font-bold ${mutedText}`}>引导与示例数据</h4>
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="press-scale w-full py-2.5 rounded-full chip-neutral text-xs font-bold flex items-center justify-center gap-1.5"
            >
              重新设置新手计划引导
            </button>
            {hasDemoData ? (
              <button
                type="button"
                onClick={() => {
                  onClearDemo()
                  notify('已清空示例数据，保留个人记录')
                }}
                className="press-scale w-full py-2.5 rounded-full bg-[#C83E31]/10 text-[#C83E31] text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                清空示例数据，开始纯个人记录
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onLoadDemo()
                  notify('已载入一周示例训练数据')
                }}
                className="press-scale w-full py-2.5 rounded-full chip-neutral text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                载入示例数据体验图表与建议
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
