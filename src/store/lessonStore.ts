import { create } from 'zustand'
import type { ScaleId } from '@/lessons/scales'

export interface LessonEvent {
  type: 'correct' | 'wrong'
  expected: number
  played: number
  timestamp: number
}

export interface LessonStats {
  correct: number
  wrong: number
  streak: number
  bestStreak: number
}

interface LessonState {
  // Current lesson configuration
  scaleId: ScaleId | null
  rootMidi: number
  sequence: number[]
  currentIndex: number

  // Statistics
  stats: LessonStats
  events: LessonEvent[]

  // Actions
  startLesson: (scaleId: ScaleId, rootMidi: number, sequence: number[]) => void
  submitNote: (midi: number) => { correct: boolean; expected: number; done: boolean }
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
  sequence: [],
  currentIndex: 0,
  stats: { ...initialStats },
  events: [],

  startLesson: (scaleId, rootMidi, sequence) =>
    set({
      scaleId,
      rootMidi,
      sequence,
      currentIndex: 0,
      stats: { ...initialStats },
      events: [],
    }),

  submitNote: (midi) => {
    const state = get()
    const { sequence, currentIndex, stats } = state

    if (currentIndex >= sequence.length) {
      return { correct: false, expected: -1, done: true }
    }

    const expected = sequence[currentIndex]
    const correct = midi === expected

    const event: LessonEvent = {
      type: correct ? 'correct' : 'wrong',
      expected,
      played: midi,
      timestamp: Date.now(),
    }

    const newStats = { ...stats }
    if (correct) {
      newStats.correct++
      newStats.streak++
      newStats.bestStreak = Math.max(newStats.bestStreak, newStats.streak)
    } else {
      newStats.wrong++
      newStats.streak = 0
    }

    // Advance if correct OR if advanceOnWrong is enabled (handled by caller)
    const newIndex = correct ? currentIndex + 1 : currentIndex
    const done = newIndex >= sequence.length

    set({
      currentIndex: newIndex,
      stats: newStats,
      events: [...state.events, event],
    })

    return { correct, expected, done }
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
