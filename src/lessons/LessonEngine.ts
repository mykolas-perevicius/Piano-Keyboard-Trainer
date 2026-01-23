import { getScaleNotes, type ScaleId } from './scales'

export type LessonMode = 'ascending' | 'descending' | 'both' | 'random'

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
  const descending = [...ascending].reverse().slice(1) // Skip duplicate octave

  let baseSequence: number[] = []

  switch (mode) {
    case 'ascending':
      baseSequence = ascending
      break
    case 'descending':
      baseSequence = descending
      break
    case 'both':
      baseSequence = [...ascending, ...descending]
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
