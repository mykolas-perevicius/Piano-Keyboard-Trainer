import { calculateAccuracy, type LessonStats } from '@/lessons/LessonEngine'
import type { ScaleId } from '@/lessons/scales'

const STORAGE_KEY = 'piano-trainer-personal-bests-v1'

export interface PersonalBest {
  bestStreak: number
  accuracy: number // Percentage
}

/** Best results of completed lessons, by personalBestKey */
export type PersonalBests = Record<string, PersonalBest>

export function personalBestKey(scaleId: ScaleId, rootMidi: number): string {
  return `${scaleId}-${rootMidi}`
}

function isPersonalBest(value: unknown): value is PersonalBest {
  if (typeof value !== 'object' || value === null) return false
  const { bestStreak, accuracy } = value as Partial<PersonalBest>
  return (
    typeof bestStreak === 'number' && Number.isInteger(bestStreak) && bestStreak >= 0 &&
    typeof accuracy === 'number' && accuracy >= 0 && accuracy <= 100
  )
}

export function loadPersonalBests(): PersonalBests {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (typeof stored === 'object' && stored !== null) {
      return Object.fromEntries(Object.entries(stored).filter(([, best]) => isPersonalBest(best)))
    }
  } catch (e) {
    console.warn('Failed to load personal bests:', e)
  }
  return {}
}

/** Streak and accuracy each keep their highest value */
function highest(a: PersonalBest | undefined, b: PersonalBest): PersonalBest {
  return a
    ? { bestStreak: Math.max(a.bestStreak, b.bestStreak), accuracy: Math.max(a.accuracy, b.accuracy) }
    : b
}

/**
 * Add a completed lesson to the bests and save them. A worse run changes nothing.
 */
export function recordPersonalBest(
  known: PersonalBests,
  key: string,
  stats: LessonStats
): PersonalBests {
  // The stored ones may be better, from another tab, and so may the known ones,
  // from when storage was blocked
  const updated: PersonalBests = { ...known }
  for (const [id, best] of Object.entries(loadPersonalBests())) updated[id] = highest(known[id], best)
  updated[key] = highest(updated[key], {
    bestStreak: stats.bestStreak,
    accuracy: calculateAccuracy(stats.correct, stats.wrong),
  })

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (e) {
    console.warn('Failed to save personal bests:', e)
  }
  return updated
}
