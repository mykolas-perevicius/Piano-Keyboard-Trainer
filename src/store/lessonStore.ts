import { create } from 'zustand'
import { scoreNote, type LessonMode, type LessonStats, type NoteResult } from '@/lessons/LessonEngine'
import type { ScaleId } from '@/lessons/scales'

export interface LessonEvent {
  type: 'correct' | 'wrong'
  expected: number
  played: number
  timestamp: number
}

interface LessonState {
  // Current lesson configuration
  scaleId: ScaleId | null
  rootMidi: number
  mode: LessonMode
  sequence: number[]
  currentIndex: number

  // Statistics
  stats: LessonStats
  events: LessonEvent[]

  // Actions
  startLesson: (scaleId: ScaleId, rootMidi: number, mode: LessonMode, sequence: number[]) => void
  submitNote: (midi: number, advanceOnWrong?: boolean) => NoteResult
  endLesson: () => void
  resetStats: () => void
}

const initialStats: LessonStats = {
  correct: 0,
  wrong: 0,
  streak: 0,
  bestStreak: 0,
}

export const useLessonStore = create<LessonState>((set, get) => ({
  scaleId: null,
  rootMidi: 60,
  mode: 'ascending',
  sequence: [],
  currentIndex: 0,
  stats: { ...initialStats },
  events: [],

  startLesson: (scaleId, rootMidi, mode, sequence) =>
    set({
      scaleId,
      rootMidi,
      mode,
      sequence,
      currentIndex: 0,
      stats: { ...initialStats },
      events: [],
    }),

  submitNote: (midi, advanceOnWrong) => {
    const state = get()
    const result = scoreNote(state, midi, advanceOnWrong)
    if (result.expected === null) return result

    const event: LessonEvent = {
      type: result.correct ? 'correct' : 'wrong',
      expected: result.expected,
      played: midi,
      timestamp: Date.now(),
    }

    set({
      currentIndex: result.currentIndex,
      stats: result.stats,
      events: [...state.events, event],
    })

    return result
  },

  endLesson: () =>
    set({
      scaleId: null,
      sequence: [],
      currentIndex: 0,
    }),

  resetStats: () =>
    set({
      stats: { ...initialStats },
      events: [],
    }),
}))

// Selector hooks
export const useLessonStats = () => useLessonStore((s) => s.stats)
export const useLessonSequence = () => useLessonStore((s) => s.sequence)
export const useLessonProgress = () => {
  const currentIndex = useLessonStore((s) => s.currentIndex)
  const sequence = useLessonStore((s) => s.sequence)
  return { currentIndex, total: sequence.length }
}
