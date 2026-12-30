import React, { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, X } from 'lucide-react'
import type { Exercise, WorkoutExercise } from '../types/fitness'
import { MUSCLES } from '../data/muscles'
import { isWorkingSet } from '../utils/analytics'

interface ReorderExercisesSheetProps {
  open: boolean
  entries: WorkoutExercise[]
  exerciseMap: Map<string, Exercise>
  isLight: boolean
  onReorder: (fromIndex: number, toIndex: number) => void
  onClose: () => void
}

/**
 * Mobile-first (iOS Safari touch + desktop mouse) exercise reorder bottom sheet.
 * Supports smooth Pointer Events drag-by-handle AND 1-tap up/down nudges.
 */
export const ReorderExercisesSheet: React.FC<ReorderExercisesSheetProps> = ({
  open,
  entries,
  exerciseMap,
  isLight,
  onReorder,
  onClose,
}) => {
  const listRef = useRef<HTMLDivElement>(null)
  const dragStateRef = useRef<{
    activeIdx: number
    lastClientY: number
  } | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragTranslateY, setDragTranslateY] = useState(0)

  if (!open) return null

  const mutedText = isLight ? 'text-zinc-500' : 'text-zinc-400'

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    idx: number,
    entryId: string,
  ) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStateRef.current = {
      activeIdx: idx,
      lastClientY: e.clientY,
    }
    setDraggingId(entryId)
    setDragTranslateY(0)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current
    const container = listRef.current
    if (!drag || !container) return

    const deltaY = e.clientY - drag.lastClientY
    setDragTranslateY(deltaY)

    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-reorder-row]'))
    if (rows.length <= 1) return

    const idx = drag.activeIdx
    // Swap upward when pointer crosses above previous row midpoint
    if (idx > 0) {
      const prevRect = rows[idx - 1].getBoundingClientRect()
      if (e.clientY < prevRect.top + prevRect.height * 0.55) {
        onReorder(idx, idx - 1)
        drag.activeIdx = idx - 1
        drag.lastClientY = e.clientY
        setDragTranslateY(0)
        return
      }
    }

    // Swap downward when pointer crosses below next row midpoint
    if (idx < rows.length - 1) {
      const nextRect = rows[idx + 1].getBoundingClientRect()
      if (e.clientY > nextRect.top + nextRect.height * 0.45) {
        onReorder(idx, idx + 1)
        drag.activeIdx = idx + 1
        drag.lastClientY = e.clientY
        setDragTranslateY(0)
      }
    }
  }

  const handlePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    dragStateRef.current = null
    setDraggingId(null)
    setDragTranslateY(0)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[84dvh] flex flex-col glass-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-base">调整动作顺序</h3>
            <p className={`text-[11px] mt-0.5 ${mutedText}`}>
              按住左侧拖拽手柄上下滑动，或点右侧箭头一键调序（已记组数完整保留）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full chip-neutral shrink-0"
            aria-label="关闭排序"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-2 select-none">
          {entries.map((entry, idx) => {
            const ex = exerciseMap.get(entry.exerciseId)
            if (!ex) return null
            const isDragging = draggingId === entry.id
            const doneCount = entry.sets.filter(isWorkingSet).length
            const totalCount = entry.sets.length

            return (
              <div
                key={entry.id}
                data-reorder-row
                style={
                  isDragging
                    ? {
                        transform: `translateY(${Math.max(-44, Math.min(44, dragTranslateY))}px) scale(1.02)`,
                        zIndex: 20,
                      }
                    : undefined
                }
                className={`rounded-[20px] px-3 py-2.5 flex items-center gap-2.5 transition-shadow ${
                  isDragging
                    ? isLight
                      ? 'bg-white shadow-[0_14px_30px_rgba(17,17,19,0.16)] ring-2 ring-[#111113] relative'
                      : 'bg-zinc-900 shadow-[0_14px_30px_rgba(0,0,0,0.5)] ring-2 ring-white relative'
                    : 'glass-surface'
                }`}
              >
                {/* Touch-safe Drag Handle */}
                <button
                  type="button"
                  onPointerDown={(e) => handlePointerDown(e, idx, entry.id)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  className="touch-none cursor-grab active:cursor-grabbing p-1.5 -ml-1 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
                  aria-label={`拖拽调整 ${ex.name} 顺序`}
                >
                  <GripVertical className="w-4 h-4" />
                </button>

                {/* Order Index */}
                <span
                  className={`w-6 h-6 rounded-full text-[11px] font-black tabular-nums flex items-center justify-center shrink-0 ${
                    isLight
                      ? 'bg-[#111113] text-white'
                      : 'bg-white text-[#111113]'
                  }`}
                >
                  {idx + 1}
                </span>

                {/* Name & Muscle */}
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm truncate">{ex.name}</div>
                  <div className={`text-[11px] truncate ${mutedText}`}>
                    {MUSCLES[ex.primaryMuscle].name} · {doneCount}/{totalCount} 组
                  </div>
                </div>

                {/* 1-Tap Up / Down Nudge */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onReorder(idx, idx - 1)}
                    className={`press-scale w-8 h-8 rounded-full flex items-center justify-center chip-neutral transition ${
                      idx === 0 ? 'opacity-30 cursor-not-allowed' : ''
                    }`}
                    aria-label={`将 ${ex.name} 上移`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === entries.length - 1}
                    onClick={() => onReorder(idx, idx + 1)}
                    className={`press-scale w-8 h-8 rounded-full flex items-center justify-center chip-neutral transition ${
                      idx === entries.length - 1 ? 'opacity-30 cursor-not-allowed' : ''
                    }`}
                    aria-label={`将 ${ex.name} 下移`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        <div className="p-4 border-t border-black/6 dark:border-white/10 safe-bottom">
          <button
            type="button"
            onClick={onClose}
            className="press-scale pill-ink w-full py-3.5 rounded-full text-sm font-bold"
          >
            完成排序
          </button>
        </div>
      </div>
    </div>
  )
}
