import React, { useState } from 'react'
import { X } from 'lucide-react'
import type { EquipmentType, Exercise, MovementPattern, MuscleId } from '../types/fitness'
import { EQUIPMENT_LABELS, MUSCLE_LIST } from '../data/muscles'

interface CreateExerciseModalProps {
  open: boolean
  onClose: () => void
  onCreate: (exercise: Exercise) => void
  isLight?: boolean
}

function inferPattern(muscle: MuscleId): MovementPattern {
  if (
    muscle === 'chest' ||
    muscle === 'shoulders_front' ||
    muscle === 'shoulders_side' ||
    muscle === 'triceps'
  ) {
    return 'push'
  }
  if (
    muscle === 'back_lats' ||
    muscle === 'back_upper' ||
    muscle === 'shoulders_rear' ||
    muscle === 'biceps'
  ) {
    return 'pull'
  }
  if (muscle === 'hamstrings' || muscle === 'glutes') return 'legs_hinge'
  if (muscle === 'quads' || muscle === 'calves') return 'legs_quad'
  return 'core'
}

export const CreateExerciseModal: React.FC<CreateExerciseModalProps> = ({
  open,
  onClose,
  onCreate,
  isLight = true,
}) => {
  const [name, setName] = useState('')
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleId>('chest')
  const [secondaryMuscles, setSecondaryMuscles] = useState<MuscleId[]>([])
  const [equipment, setEquipment] = useState<EquipmentType>('dumbbell')
  const [cueText, setCueText] = useState('')

  if (!open) return null

  const toggleSecondary = (id: MuscleId) => {
    if (id === primaryMuscle) return
    setSecondaryMuscles((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return

    const newEx: Exercise = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      enName: 'Custom Exercise',
      primaryMuscle,
      secondaryMuscles: secondaryMuscles.filter((m) => m !== primaryMuscle),
      equipment,
      movementPattern: inferPattern(primaryMuscle),
      cues: cueText.trim()
        ? cueText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
        : ['保持动作全程可控，感受目标肌群收缩与拉伸'],
      isCustom: true,
    }
    onCreate(newEx)
    setName('')
    setSecondaryMuscles([])
    setCueText('')
    onClose()
  }

  const activePill = isLight ? 'bg-[#111113] text-white' : 'bg-white text-[#111113]'

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45 backdrop-blur-md"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md mx-auto rounded-t-[32px] max-h-[88dvh] flex flex-col glass-sheet"
      >
        <div className="p-4 border-b border-black/6 dark:border-white/10 flex items-center justify-between">
          <h3 className="font-bold text-base">新增自定义动作</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full chip-neutral"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 mb-1.5">动作名称 *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：单臂绳索下拉、史密斯弓箭步"
              className="input-minimal w-full px-4 py-2.5 rounded-2xl text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 mb-1.5">器械类型</label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(EQUIPMENT_LABELS) as EquipmentType[]).map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => setEquipment(eq)}
                  className={`press-scale px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                    equipment === eq ? activePill : 'chip-neutral'
                  }`}
                >
                  {EQUIPMENT_LABELS[eq]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 mb-1.5">
              主要训练部位（单选，计 1 组）
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPrimaryMuscle(m.id)
                    setSecondaryMuscles((prev) => prev.filter((x) => x !== m.id))
                  }}
                  className={`press-scale px-3 py-1.5 rounded-full text-xs font-bold transition ${
                    primaryMuscle === m.id ? activePill : 'chip-neutral'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 mb-1.5">
              协同辅助部位（可多选，可选填）
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_LIST.filter((m) => m.id !== primaryMuscle).map((m) => {
                const active = secondaryMuscles.includes(m.id)
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleSecondary(m.id)}
                    className={`press-scale px-3 py-1 rounded-full text-xs font-bold transition ${
                      active ? activePill : 'chip-neutral'
                    }`}
                  >
                    {m.shortName}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 mb-1.5">
              动作要点（可选）
            </label>
            <textarea
              rows={2}
              value={cueText}
              onChange={(e) => setCueText(e.target.value)}
              placeholder="每行写一条要点，训练时随时点开查看"
              className="input-minimal w-full px-4 py-2.5 rounded-2xl text-sm outline-none"
            />
          </div>
        </div>

        <div className="p-4 border-t border-black/6 dark:border-white/10 safe-bottom">
          <button
            type="submit"
            disabled={!name.trim()}
            className="press-scale pill-ink w-full py-3.5 rounded-full font-bold text-sm disabled:opacity-40"
          >
            保存到动作库
          </button>
        </div>
      </form>
    </div>
  )
}
