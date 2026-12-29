import type { SongId } from '@/songs/songs'

const STORAGE_KEY = 'piano-trainer-song-bests-v1'

/** Highest score, as a percentage, of each song played to the end */
export type SongBests = Partial<Record<SongId, number>>

export function loadSongBests(): SongBests {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (typeof stored === 'object' && stored !== null) {
      return Object.fromEntries(
        Object.entries(stored).filter(([, best]) => typeof best === 'number' && best >= 0 && best <= 100)
      )
    }
  } catch (e) {
    console.warn('Failed to load song scores:', e)
  }
  return {}
}

export function recordSongBest(known: SongBests, id: SongId, score: number): SongBests {
  // The stored ones may be newer, from another tab
  const bests = { ...known, ...loadSongBests() }
  const updated = { ...bests, [id]: Math.max(score, bests[id] ?? 0, known[id] ?? 0) }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (e) {
    console.warn('Failed to save song scores:', e)
  }
  return updated
}
