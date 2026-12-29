import { decodeTake, encodeTake, type TakeNote } from '@/recording/take'

const STORAGE_KEY = 'piano-trainer-takes-v1'

export const MAX_SAVED_TAKES = 5

export interface SavedTake {
  number: number // Counts up, also after others are deleted
  notes: TakeNote[]
}

function toSavedTake(value: unknown): SavedTake | null {
  if (typeof value !== 'object' || value === null) return null
  const { number, code } = value as { number?: unknown; code?: unknown }
  if (!Number.isSafeInteger(number) || typeof code !== 'string') return null
  const notes = decodeTake(code)
  return notes && { number: number as number, notes }
}

export function loadTakes(): SavedTake[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (Array.isArray(stored)) {
      return stored.map(toSavedTake).filter((take) => take !== null).slice(-MAX_SAVED_TAKES)
    }
  } catch (e) {
    console.warn('Failed to load takes:', e)
  }
  return []
}

export function saveTakes(takes: SavedTake[]): void {
  try {
    const stored = takes.map(({ number, notes }) => ({ number, code: encodeTake(notes) }))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  } catch (e) {
    console.warn('Failed to save takes:', e)
  }
}

/** Add a take after the others. The oldest one makes room when there are too many. */
export function addTake(takes: SavedTake[], notes: TakeNote[]): SavedTake[] {
  const number = Math.max(0, ...takes.map((take) => take.number)) + 1
  return [...takes, { number, notes }].slice(-MAX_SAVED_TAKES)
}
