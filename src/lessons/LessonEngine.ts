import { getScaleNotes, type ScaleId } from './scales'

export type LessonMode = 'ascending' | 'descending' | 'both' | 'random'

export const LESSON_MODE_OPTIONS: { value: LessonMode; label: string }[] = [
  { value: 'ascending', label: 'Up' },
  { value: 'descending', label: 'Down' },
  { value: 'both', label: 'Up and down' },
  { value: 'random', label: 'Random' },
]

export interface LessonConfig {
  scaleId: ScaleId
  rootMidi: number
  mode: LessonMode
  repeatCount: number  // How many times to repeat the sequence
}

/**
 * Generate a practice sequence for a lesson
 */
export function generateSequence(config: LessonConfig): number[] {
  const { scaleId, rootMidi, mode, repeatCount } = config

  const ascending = getScaleNotes(scaleId, rootMidi)
  const descending = [...ascending].reverse()

  let baseSequence: number[] = []

  switch (mode) {
    case 'ascending':
      baseSequence = ascending
      break
    case 'descending':
      baseSequence = descending
      break
    case 'both':
      baseSequence = [...ascending, ...descending.slice(1)] // Skip duplicate octave
      break
    case 'random':
      // Shuffle the ascending notes
      baseSequence = shuffleArray([...ascending])
      break
  }

  // Repeat the sequence
  const fullSequence: number[] = []
  for (let i = 0; i < repeatCount; i++) {
    fullSequence.push(...baseSequence)
  }

  return fullSequence
}

/**
 * Simple Fisher-Yates shuffle
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

export interface LessonStats {
  correct: number
  wrong: number
  streak: number
  bestStreak: number
}

export interface LessonProgress {
  sequence: number[]
  currentIndex: number
  stats: LessonStats
}

export interface NoteResult {
  correct: boolean
  expected: number | null  // Note that was asked for, null after the end
  next: number | null      // Note to play next, null when the lesson is done
  done: boolean
  currentIndex: number
  stats: LessonStats
}

/**
 * Score a played note. The lesson moves on after a correct note, or after any
 * note with advanceOnWrong.
 */
export function scoreNote(
  { sequence, currentIndex, stats }: LessonProgress,
  midi: number,
  advanceOnWrong: boolean = false
): NoteResult {
  if (currentIndex >= sequence.length) {
    return { correct: false, expected: null, next: null, done: true, currentIndex, stats }
  }

  const expected = sequence[currentIndex]
  const correct = midi === expected
  const streak = correct ? stats.streak + 1 : 0
  const newIndex = correct || advanceOnWrong ? currentIndex + 1 : currentIndex

  return {
    correct,
    expected,
    next: sequence[newIndex] ?? null,
    done: newIndex >= sequence.length,
    currentIndex: newIndex,
    stats: {
      correct: stats.correct + (correct ? 1 : 0),
      wrong: stats.wrong + (correct ? 0 : 1),
      streak,
      bestStreak: Math.max(stats.bestStreak, streak),
    },
  }
}

/**
 * Calculate accuracy percentage
 */
export function calculateAccuracy(correct: number, wrong: number): number {
  const total = correct + wrong
  if (total === 0) return 100
  return Math.round((correct / total) * 100)
}

/**
 * Get a performance rating based on accuracy
 */
export function getPerformanceRating(accuracy: number): string {
  if (accuracy >= 95) return 'Perfect!'
  if (accuracy >= 85) return 'Excellent!'
  if (accuracy >= 70) return 'Good'
  if (accuracy >= 50) return 'Keep Practicing'
  return 'Needs Work'
}
