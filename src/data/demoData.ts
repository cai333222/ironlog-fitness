import type { WorkoutSession } from '../types/fitness'

const HOUR = 3600 * 1000
const DAY = 24 * HOUR

function mkSet(id: string, weight: number, reps: number, type: 'working' | 'warmup' = 'working') {
  return { id, weight, reps, type, completed: true }
}

/**
 * Generates realistic recent workout sessions from the last 10 days so first-time
 * users can immediately explore the muscle heatmap, volume analytics, PR chart,
 * progressive overload suggestions, and push/pull balance diagnosis.
 * All demo records carry `isDemo: true` and can be cleared with one tap.
 */
export function createDemoSessions(now = Date.now()): WorkoutSession[] {
  return [
    // Earlier weeks demo sessions (makes 16-week activity heatmap & 1RM trends rich without altering 7d advice!)
    {
      id: 'demo_older_1',
      name: '推日 · 胸肩三头',
      startedAt: now - 22 * DAY - 50 * 60 * 1000,
      endedAt: now - 22 * DAY,
      isDemo: true,
      exercises: [
        {
          id: 'do1_e1',
          exerciseId: 'barbell_bench_press',
          sets: [mkSet('do1_s1', 60, 10), mkSet('do1_s2', 60, 10), mkSet('do1_s3', 60, 10), mkSet('do1_s4', 60, 9)],
        },
        {
          id: 'do1_e2',
          exerciseId: 'incline_dumbbell_press',
          sets: [mkSet('do1_s5', 18, 12), mkSet('do1_s6', 18, 12), mkSet('do1_s7', 18, 11)],
        },
      ],
    },
    {
      id: 'demo_older_2',
      name: '拉日 · 背部二头',
      startedAt: now - 19 * DAY - 48 * 60 * 1000,
      endedAt: now - 19 * DAY,
      isDemo: true,
      exercises: [
        {
          id: 'do2_e1',
          exerciseId: 'lat_pulldown',
          sets: [mkSet('do2_s1', 50, 10), mkSet('do2_s2', 50, 10), mkSet('do2_s3', 50, 10), mkSet('do2_s4', 50, 9)],
        },
        {
          id: 'do2_e2',
          exerciseId: 'seated_cable_row',
          sets: [mkSet('do2_s5', 45, 10), mkSet('do2_s6', 45, 10), mkSet('do2_s7', 45, 10)],
        },
        {
          id: 'do2_e3',
          exerciseId: 'barbell_curl',
          sets: [mkSet('do2_s8', 22.5, 12), mkSet('do2_s9', 22.5, 12), mkSet('do2_s10', 22.5, 11)],
        },
      ],
    },
    {
      id: 'demo_older_3',
      name: '腿臀日 · 下肢强化',
      startedAt: now - 15 * DAY - 56 * 60 * 1000,
      endedAt: now - 15 * DAY,
      isDemo: true,
      exercises: [
        {
          id: 'do3_e1',
          exerciseId: 'barbell_squat',
          sets: [mkSet('do3_s1', 75, 8), mkSet('do3_s2', 75, 8), mkSet('do3_s3', 75, 8), mkSet('do3_s4', 75, 8)],
        },
        {
          id: 'do3_e2',
          exerciseId: 'romanian_deadlift',
          sets: [mkSet('do3_s5', 60, 10), mkSet('do3_s6', 60, 10), mkSet('do3_s7', 60, 10)],
        },
        {
          id: 'do3_e3',
          exerciseId: 'leg_press',
          sets: [mkSet('do3_s8', 110, 12), mkSet('do3_s9', 110, 12), mkSet('do3_s10', 110, 12)],
        },
      ],
    },
    {
      id: 'demo_older_4',
      name: '上肢综合日',
      startedAt: now - 11 * DAY - 54 * 60 * 1000,
      endedAt: now - 11 * DAY,
      isDemo: true,
      exercises: [
        {
          id: 'do4_e1',
          exerciseId: 'barbell_bench_press',
          sets: [mkSet('do4_s1', 62.5, 10), mkSet('do4_s2', 62.5, 10), mkSet('do4_s3', 62.5, 10), mkSet('do4_s4', 62.5, 10)],
        },
        {
          id: 'do4_e2',
          exerciseId: 'lat_pulldown',
          sets: [mkSet('do4_s5', 52.5, 10), mkSet('do4_s6', 52.5, 10), mkSet('do4_s7', 52.5, 10), mkSet('do4_s8', 52.5, 10)],
        },
        {
          id: 'do4_e3',
          exerciseId: 'dumbbell_lateral_raise',
          sets: [mkSet('do4_s9', 8, 12), mkSet('do4_s10', 8, 12), mkSet('do4_s11', 8, 12)],
        },
      ],
    },
    // 8 days ago — Push session #1 (creates history for progressive overload & chart)
    {
      id: 'demo_push_prev',
      name: '推日 · 胸肩三头',
      startedAt: now - 8 * DAY - 55 * 60 * 1000,
      endedAt: now - 8 * DAY,
      isDemo: true,
      exercises: [
        {
          id: 'dp1_e1',
          exerciseId: 'barbell_bench_press',
          sets: [
            mkSet('dp1_s0', 40, 12, 'warmup'),
            mkSet('dp1_s1', 65, 10),
            mkSet('dp1_s2', 65, 10),
            mkSet('dp1_s3', 65, 10),
            mkSet('dp1_s4', 65, 10),
          ],
        },
        {
          id: 'dp1_e2',
          exerciseId: 'incline_dumbbell_press',
          sets: [
            mkSet('dp1_s5', 20, 12),
            mkSet('dp1_s6', 20, 12),
            mkSet('dp1_s7', 20, 12),
            mkSet('dp1_s8', 20, 12),
          ],
        },
        {
          id: 'dp1_e3',
          exerciseId: 'dumbbell_lateral_raise',
          sets: [
            mkSet('dp1_s9', 8, 15),
            mkSet('dp1_s10', 8, 15),
            mkSet('dp1_s11', 8, 14),
            mkSet('dp1_s12', 8, 14),
          ],
        },
        {
          id: 'dp1_e4',
          exerciseId: 'cable_triceps_pushdown',
          sets: [
            mkSet('dp1_s13', 25, 12),
            mkSet('dp1_s14', 25, 12),
            mkSet('dp1_s15', 25, 11),
          ],
        },
      ],
    },
    // 5 days ago — Pull session
    {
      id: 'demo_pull_1',
      name: '拉日 · 背部二头',
      startedAt: now - 5 * DAY - 50 * 60 * 1000,
      endedAt: now - 5 * DAY,
      isDemo: true,
      exercises: [
        {
          id: 'dpl_e1',
          exerciseId: 'lat_pulldown',
          sets: [
            mkSet('dpl_s1', 50, 12),
            mkSet('dpl_s2', 55, 10),
            mkSet('dpl_s3', 55, 10),
            mkSet('dpl_s4', 55, 9),
          ],
        },
        {
          id: 'dpl_e2',
          exerciseId: 'seated_cable_row',
          sets: [
            mkSet('dpl_s5', 45, 12),
            mkSet('dpl_s6', 50, 10),
            mkSet('dpl_s7', 50, 10),
            mkSet('dpl_s8', 50, 10),
          ],
        },
        {
          id: 'dpl_e3',
          exerciseId: 'barbell_curl',
          sets: [
            mkSet('dpl_s9', 25, 12),
            mkSet('dpl_s10', 25, 12),
            mkSet('dpl_s11', 25, 10),
          ],
        },
      ],
    },
    // 3 days ago — Push session #2 (stronger bench, repeated 20x12 incline DB -> triggers overload suggestion!)
    {
      id: 'demo_push_2',
      name: '推日 · 胸肩三头强化',
      startedAt: now - 3 * DAY - 62 * 60 * 1000,
      endedAt: now - 3 * DAY,
      isDemo: true,
      exercises: [
        {
          id: 'dp2_e1',
          exerciseId: 'barbell_bench_press',
          sets: [
            mkSet('dp2_s0', 40, 12, 'warmup'),
            mkSet('dp2_s1', 70, 8),
            mkSet('dp2_s2', 70, 8),
            mkSet('dp2_s3', 70, 8),
            mkSet('dp2_s4', 70, 7),
          ],
        },
        {
          id: 'dp2_e2',
          exerciseId: 'incline_dumbbell_press',
          sets: [
            mkSet('dp2_s5', 20, 12),
            mkSet('dp2_s6', 20, 12),
            mkSet('dp2_s7', 20, 12),
            mkSet('dp2_s8', 20, 12),
          ],
        },
        {
          id: 'dp2_e3',
          exerciseId: 'pec_deck_fly',
          sets: [
            mkSet('dp2_s9', 45, 12),
            mkSet('dp2_s10', 45, 12),
            mkSet('dp2_s11', 45, 12),
            mkSet('dp2_s12', 45, 11),
          ],
        },
        {
          id: 'dp2_e4',
          exerciseId: 'seated_db_shoulder_press',
          sets: [
            mkSet('dp2_s13', 16, 10),
            mkSet('dp2_s14', 16, 10),
            mkSet('dp2_s15', 16, 9),
          ],
        },
        {
          id: 'dp2_e5',
          exerciseId: 'dumbbell_lateral_raise',
          sets: [
            mkSet('dp2_s16', 10, 14),
            mkSet('dp2_s17', 10, 13),
            mkSet('dp2_s18', 10, 12),
            mkSet('dp2_s19', 10, 12),
          ],
        },
        {
          id: 'dp2_e6',
          exerciseId: 'cable_triceps_pushdown',
          sets: [
            mkSet('dp2_s20', 27.5, 12),
            mkSet('dp2_s21', 27.5, 12),
            mkSet('dp2_s22', 27.5, 12),
            mkSet('dp2_s23', 27.5, 12),
          ],
        },
      ],
    },
    // 1 day ago — Legs session (quad-focused, light hamstrings -> great advice insights)
    {
      id: 'demo_legs_1',
      name: '腿部训练',
      startedAt: now - 28 * HOUR - 52 * 60 * 1000,
      endedAt: now - 28 * HOUR,
      isDemo: true,
      exercises: [
        {
          id: 'dl1_e1',
          exerciseId: 'barbell_squat',
          sets: [
            mkSet('dl1_s0', 50, 10, 'warmup'),
            mkSet('dl1_s1', 80, 8),
            mkSet('dl1_s2', 80, 8),
            mkSet('dl1_s3', 80, 8),
            mkSet('dl1_s4', 80, 7),
          ],
        },
        {
          id: 'dl1_e2',
          exerciseId: 'leg_press',
          sets: [
            mkSet('dl1_s5', 120, 12),
            mkSet('dl1_s6', 120, 12),
            mkSet('dl1_s7', 120, 11),
            mkSet('dl1_s8', 120, 10),
          ],
        },
        {
          id: 'dl1_e3',
          exerciseId: 'leg_extension',
          sets: [
            mkSet('dl1_s9', 45, 14),
            mkSet('dl1_s10', 45, 14),
            mkSet('dl1_s11', 45, 13),
          ],
        },
        {
          id: 'dl1_e4',
          exerciseId: 'hanging_leg_raise',
          sets: [
            mkSet('dl1_s12', 0, 12),
            mkSet('dl1_s13', 0, 12),
            mkSet('dl1_s14', 0, 10),
          ],
        },
      ],
    },
  ]
}
