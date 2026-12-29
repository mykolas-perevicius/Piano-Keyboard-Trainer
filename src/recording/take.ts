import { PIANO_HIGH, PIANO_LOW } from '@/lib/pianoLayout'

/** A recording: notes in the order they were started */
export interface TakeNote {
  midi: number
  start: number // ms from the first note
  duration: number // ms
}

export const MAX_TAKE_NOTES = 400
export const MAX_TAKE_MS = 3 * 60 * 1000

/*
 * As text, for links and storage: base64url of a version byte, then for each note
 * the time since the previous one, the MIDI number and the length. Times are in
 * steps of 10 ms, as variable-length numbers of 7 bits a byte, lowest first.
 */
const VERSION = 1
const STEP_MS = 10
const MAX_NUMBER_BYTES = 3 // Enough for MAX_TAKE_MS
const MAX_CODE_LENGTH = Math.ceil(((1 + MAX_TAKE_NOTES * (2 * MAX_NUMBER_BYTES + 1)) * 4) / 3)

export function getTakeLength(notes: TakeNote[]): number {
  return Math.max(0, ...notes.map(({ start, duration }) => start + duration))
}

export function encodeTake(notes: TakeNote[]): string {
  const bytes = [VERSION]
  const pushNumber = (value: number) => {
    for (; value > 127; value >>= 7) bytes.push((value & 127) | 128)
    bytes.push(value)
  }
  let previous = 0
  for (const { midi, start, duration } of notes) {
    const step = Math.round(start / STEP_MS)
    pushNumber(step - previous)
    bytes.push(midi)
    pushNumber(Math.max(1, Math.round(duration / STEP_MS)))
    previous = step
  }
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}

/**
 * Read a take from a link or from storage. Anyone can write a link, so everything
 * is checked. Null unless all of it is a take that this app could have made.
 */
export function decodeTake(code: string): TakeNote[] | null {
  if (code.length > MAX_CODE_LENGTH || !/^[\w-]+$/.test(code)) return null
  let bytes: string
  try {
    bytes = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
  } catch {
    return null
  }
  if (bytes.charCodeAt(0) !== VERSION) return null

  let position = 1
  const readNumber = (): number | null => {
    let value = 0
    for (let i = 0; i < MAX_NUMBER_BYTES && position < bytes.length; i++) {
      const byte = bytes.charCodeAt(position++)
      value |= (byte & 127) << (7 * i)
      if (byte < 128) return value
    }
    return null
  }

  const notes: TakeNote[] = []
  let start = 0
  while (position < bytes.length) {
    const gap = readNumber()
    const midi = bytes.charCodeAt(position++) // NaN past the end
    const length = readNumber()
    if (gap === null || length === null || length === 0) return null
    if (!(midi >= PIANO_LOW && midi <= PIANO_HIGH)) return null
    start += gap * STEP_MS
    const duration = length * STEP_MS
    if (start + duration > MAX_TAKE_MS || notes.length === MAX_TAKE_NOTES) return null
    notes.push({ midi, start, duration })
  }
  return notes.length > 0 ? notes : null
}

const LINK_KEY = '#take='

/** Link that opens the given page with a take. The part after # stays in the browser. */
export function getTakeLink(pageUrl: string, notes: TakeNote[]): string {
  return pageUrl.split('#')[0] + LINK_KEY + encodeTake(notes)
}

/** The take in the # part of the address: undefined without one, null if it is unusable */
export function readTakeLink(hash: string): TakeNote[] | null | undefined {
  return hash.startsWith(LINK_KEY) ? decodeTake(hash.slice(LINK_KEY.length)) : undefined
}

export interface TakeEvent {
  at: number // ms from the start
  midi: number
  on: boolean
}

/**
 * The key presses and releases of a take, in order. A key that is played again
 * before the end of its last note is let go of first.
 */
export function getTakeEvents(notes: TakeNote[]): TakeEvent[] {
  const events = notes.flatMap(({ midi, start, duration }, i): TakeEvent[] => {
    const again = notes.find((other, j) => j > i && other.midi === midi)
    const end = Math.min(start + duration, again?.start ?? Infinity)
    return [
      { at: start, midi, on: true },
      { at: end, midi, on: false },
    ]
  })
  return events.sort((a, b) => a.at - b.at || Number(a.on) - Number(b.on))
}
