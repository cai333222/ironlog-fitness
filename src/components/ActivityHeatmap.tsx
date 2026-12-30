import React, { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import type { WorkoutSession } from '../types/fitness'
import { isWorkingSet } from '../utils/analytics'

interface ActivityHeatmapProps {
  sessions: WorkoutSession[]
  unit: 'kg' | 'lb'
  isLight: boolean
}

interface DayCell {
  key: string // YYYY-MM-DD
  date: Date
  isFuture: boolean
  isToday: boolean
  sets: number
  volume: number
  sessions: WorkoutSession[]
  level: 0 | 1 | 2 | 3
}

function toDayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * openGym-inspired GitHub contribution consistency heatmap styled in
 * monochrome editorial gallery grays & obsidian black.
 */
export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ sessions, unit, isLight }) => {
  const WEEKS = 16
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const { columns, monthLabels, activeDaysCount, weeklyStreak, dayMap } = useMemo(() => {
    // Group sessions by local calendar day
    const map = new Map<string, { sets: number; volume: number; sessions: WorkoutSession[] }>()
    for (const s of sessions) {
      const k = toDayKey(new Date(s.startedAt))
      const entry = map.get(k) ?? { sets: 0, volume: 0, sessions: [] }
      let setsCount = 0
      let vol = 0
      for (const ex of s.exercises) {
        for (const set of ex.sets) {
          if (!isWorkingSet(set)) continue
          setsCount += 1
          vol += set.weight * set.reps
        }
      }
      entry.sets += setsCount
      entry.volume += Math.round(vol)
      entry.sessions.push(s)
      map.set(k, entry)
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayKey = toDayKey(today)

    // Align grid columns Monday (0) -> Sunday (6)
    const todayDow = (today.getDay() + 6) % 7 // Mon=0 .. Sun=6
    const currentWeekMonday = new Date(today)
    currentWeekMonday.setDate(today.getDate() - todayDow)

    const startMonday = new Date(currentWeekMonday)
    startMonday.setDate(currentWeekMonday.getDate() - (WEEKS - 1) * 7)

    const cols: DayCell[][] = []
    const mLabels: { colIdx: number; label: string }[] = []
    const fullMap = new Map<string, DayCell>()
    let activeDays = 0
    let lastMonth = -1

    for (let w = 0; w < WEEKS; w++) {
      const col: DayCell[] = []
      const colStart = new Date(startMonday)
      colStart.setDate(startMonday.getDate() + w * 7)
      const colMonth = colStart.getMonth()
      if (colMonth !== lastMonth) {
        mLabels.push({ colIdx: w, label: `${colMonth + 1}月` })
        lastMonth = colMonth
      }

      for (let d = 0; d < 7; d++) {
        const dt = new Date(startMonday)
        dt.setDate(startMonday.getDate() + w * 7 + d)
        const key = toDayKey(dt)
        const isFuture = dt.getTime() > today.getTime()
        const agg = map.get(key)
        const sets = agg?.sets ?? 0
        const level: 0 | 1 | 2 | 3 =
          sets === 0 ? 0 : sets < 10 ? 1 : sets < 18 ? 2 : 3
        if (sets > 0 && !isFuture) activeDays++

        const cell: DayCell = {
          key,
          date: dt,
          isFuture,
          isToday: key === todayKey,
          sets,
          volume: agg?.volume ?? 0,
          sessions: agg?.sessions ?? [],
          level,
        }
        col.push(cell)
        fullMap.set(key, cell)
      }
      cols.push(col)
    }

    // Calculate consecutive active weeks ending this week (or last week if this week hasn't started yet)
    let streak = 0
    for (let w = cols.length - 1; w >= 0; w--) {
      const hasSession = cols[w].some((c) => c.sets > 0)
      if (hasSession) {
        streak++
      } else if (w === cols.length - 1) {
        // Current week still in progress; allow checking previous week
        continue
      } else {
        break
      }
    }

    return {
      columns: cols,
      monthLabels: mLabels,
      activeDaysCount: activeDays,
      weeklyStreak: streak,
      dayMap: fullMap,
    }
  }, [sessions])

  const selectedCell = selectedKey ? dayMap.get(selectedKey) ?? null : null
  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'

  const cellColor = (cell: DayCell) => {
    if (cell.isFuture) return 'transparent'
    if (isLight) {
      if (cell.level === 0) return '#ECEEF1'
      if (cell.level === 1) return '#B8BCC4'
      if (cell.level === 2) return '#52525B'
      return '#111113'
    }
    if (cell.level === 0) return '#1E1E22'
    if (cell.level === 1) return '#52525B'
    if (cell.level === 2) return '#A1A1AA'
    return '#FAFAFA'
  }

  return (
    <section className="glass-surface rounded-[30px] p-5">
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <div>
          <h2 className="text-sm font-extrabold tracking-tight">打卡热力日历</h2>
          <p className={`text-[11px] mt-0.5 ${mutedText}`}>近 16 周力量训练坚持轨迹</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full chip-neutral tabular-nums">
            {activeDaysCount} 天打卡
          </span>
          <span
            className={`text-[10px] font-bold px-2.5 py-1 rounded-full tabular-nums ${
              isLight ? 'bg-[#111113] text-white' : 'bg-white text-[#111113]'
            }`}
          >
            连续 {weeklyStreak} 周
          </span>
        </div>
      </div>

      {/* Month header row */}
      <div className="flex items-center pl-6 mb-1.5 relative h-3.5">
        {monthLabels.map((m) => (
          <span
            key={`${m.colIdx}-${m.label}`}
            className="text-[9px] font-medium text-zinc-400 absolute"
            style={{ left: `calc(24px + ${(m.colIdx / WEEKS) * 100}% * 0.92)` }}
          >
            {m.label}
          </span>
        ))}
      </div>

      {/* 7x16 Heatmap Matrix */}
      <div className="flex gap-1.5 items-stretch">
        {/* Weekday Axis */}
        <div className="grid grid-rows-7 gap-[3px] text-[9px] text-zinc-400 font-medium w-4 shrink-0 items-center text-right pr-0.5">
          <span>一</span>
          <span />
          <span>三</span>
          <span />
          <span>五</span>
          <span />
          <span>日</span>
        </div>

        {/* Columns */}
        <div className="flex-1 grid grid-cols-16 gap-[3px]">
          {columns.map((col, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
              {col.map((cell) => {
                const isSelected = selectedKey === cell.key
                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => setSelectedKey((prev) => (prev === cell.key ? null : cell.key))}
                    className={`aspect-square w-full rounded-[4px] transition-transform active:scale-90 ${
                      cell.isFuture ? 'pointer-events-none opacity-0' : ''
                    } ${
                      isSelected
                        ? 'ring-[1.5px] ring-[#C83E31] ring-offset-1 ring-offset-white dark:ring-offset-zinc-900'
                        : cell.isToday
                          ? 'ring-1 ring-zinc-900/40 dark:ring-white/50'
                          : ''
                    }`}
                    style={{ backgroundColor: cellColor(cell) }}
                    title={`${cell.key}: ${cell.sets} 组`}
                    aria-label={`${cell.key} 完成 ${cell.sets} 组`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Scale Legend */}
      <div className="flex items-center justify-between mt-3 text-[10px] text-zinc-400">
        <span>点击格子查看当日记录</span>
        <div className="flex items-center gap-1">
          <span>少</span>
          {[0, 1, 2, 3].map((lvl) => (
            <span
              key={lvl}
              className="w-2.5 h-2.5 rounded-[3px] inline-block"
              style={{
                backgroundColor: isLight
                  ? ['#ECEEF1', '#B8BCC4', '#52525B', '#111113'][lvl]
                  : ['#1E1E22', '#52525B', '#A1A1AA', '#FAFAFA'][lvl],
              }}
            />
          ))}
          <span>多</span>
        </div>
      </div>

      {/* Selected Day Popover Card */}
      {selectedCell && (
        <div className="mt-3.5 rounded-[20px] p-3.5 bg-[#111113] text-white animate-soft-pop">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold tabular-nums">
              {selectedCell.date.toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                weekday: 'short',
              })}
            </span>
            <button
              type="button"
              onClick={() => setSelectedKey(null)}
              className="p-1 rounded-full bg-white/12 text-white/75"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          {selectedCell.sessions.length === 0 ? (
            <p className="text-[11px] text-white/65">休息恢复日 · 肌肉正在超量恢复</p>
          ) : (
            <div className="space-y-1">
              {selectedCell.sessions.map((s) => (
                <div key={s.id} className="text-xs font-semibold text-white">
                  {s.name}
                </div>
              ))}
              <div className="text-[11px] text-white/70 tabular-nums">
                累计 {selectedCell.sets} 正式组 · 容量 {selectedCell.volume} {unit}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
