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

/**
 * Add a completed lesson to the bests and save them. Streak and accuracy each
 * keep their highest value, so a worse run changes nothing.
 */
export function recordPersonalBest(
  known: PersonalBests,
  key: string,
  stats: LessonStats
): PersonalBests {
  // The stored ones may be newer, from another tab; the known ones are all there
  // is when storage is blocked
  const bests = { ...known, ...loadPersonalBests() }
  const previous = [known[key], bests[key]].filter((best) => best !== undefined)
  const updated: PersonalBests = {
    ...bests,
    [key]: {
      bestStreak: Math.max(stats.bestStreak, ...previous.map((best) => best.bestStreak)),
      accuracy: Math.max(
        calculateAccuracy(stats.correct, stats.wrong),
        ...previous.map((best) => best.accuracy)
      ),
    },
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (e) {
    console.warn('Failed to save personal bests:', e)
  }
  return updated
}
