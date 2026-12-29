import { countWhiteKeys, isBlackKey } from '@/audio/midi'

/** From the lowest key of a piano, A0, to the highest a computer key can reach, C9 */
export const PIANO_LOW = 21
export const PIANO_HIGH = 120

// One, two or three octaves, with the C on top
const KEY_COUNTS = [22, 15, 8]
const MIN_KEY_WIDTH = 38
// Below this a finger hits two keys. Only used to fit a whole lesson or song.
const MIN_SQUEEZED_WIDTH = 30
const MAX_KEY_WIDTH = 60

export interface NoteRange {
  low: number
  high: number
}

export interface PianoView {
  low: number // First and last key shown, both white
  high: number
  keyWidth: number // Of a white key, in px
}

export interface PianoViewOptions {
  width: number // Room for the keys, in px
  baseMidi: number // Lowest note of the computer keyboard, a C
  octaveShift: number // Moved by the player
  range?: NoteRange | null // Notes of the running lesson, song or replay
  focusNote?: number | null // The one to play now
}

const whiteAtOrBelow = (midi: number) => (isBlackKey(midi) ? midi - 1 : midi)
const whiteAtOrAbove = (midi: number) => (isBlackKey(midi) ? midi + 1 : midi)

/** The key `count - 1` white keys above a white key */
function lastOf(low: number, count: number): number {
  let high = low
  for (let left = count - 1; left > 0; high++) {
    if (!isBlackKey(high + 1)) left--
  }
  return high
}

/** Show `count` white keys from `low`, moved down when they would run off the piano */
function viewFrom(low: number, count: number, width: number): PianoView {
  while (low > PIANO_LOW && lastOf(low, count) > PIANO_HIGH) low = whiteAtOrBelow(low - 1)
  return { low, high: lastOf(low, count), keyWidth: Math.min(width / count, MAX_KEY_WIDTH) }
}

/**
 * Choose which keys to show. As many octaves as fit with keys wide enough to hit,
 * and the notes of a lesson or song all at once if at all possible.
 */
export function getPianoView(options: PianoViewOptions): PianoView {
  const { width, baseMidi, octaveShift, range, focusNote } = options
  const count = KEY_COUNTS.find((keys) => width / keys >= MIN_KEY_WIDTH) ?? 8

  // A single octave is only for touch, where higher notes also sound better on
  // small speakers
  const start = (count === 8 ? baseMidi + 12 : baseMidi) + octaveShift * 12
  const view = viewFrom(whiteAtOrBelow(Math.max(PIANO_LOW, Math.min(start, PIANO_HIGH))), count, width)
  if (!range || (range.low >= view.low && range.high <= view.high)) return view

  const low = whiteAtOrBelow(range.low)
  const needed = countWhiteKeys(low, whiteAtOrAbove(range.high))
  if (needed <= count || width / needed >= MIN_SQUEEZED_WIDTH) {
    return viewFrom(low, Math.max(needed, count), width)
  }

  // Too many keys: turn the page when the note to play is not on it
  const focus = Math.max(range.low, Math.min(focusNote ?? range.low, range.high))
  let pageLow = low
  while (lastOf(pageLow, count) < focus) pageLow = lastOf(pageLow, count)
  return viewFrom(pageLow, count, width)
}

/**
 * The octave shift that brings a key into view. A lesson, song or replay stays as it
 * is, since its own notes are in view already.
 */
export function getShiftTo(options: PianoViewOptions, midi: number): number {
  if (options.range) return options.octaveShift
  const viewAt = (octaveShift: number) => getPianoView({ ...options, octaveShift })
  let shift = options.octaveShift
  while (viewAt(shift).low > Math.max(midi, PIANO_LOW)) shift--
  while (viewAt(shift).high < Math.min(midi, PIANO_HIGH)) shift++
  return shift
}

/** Left edge of a key from the left of the first one, and its width, in px */
export function getKeyPosition(midi: number, { low, keyWidth }: PianoView) {
  if (!isBlackKey(midi)) return { left: (countWhiteKeys(low, midi) - 1) * keyWidth, width: keyWidth }
  // Centred on the line between two white keys
  const width = keyWidth * (2 / 3)
  return { left: countWhiteKeys(low, midi) * keyWidth - width / 2, width }
}

export function getNoteRange(notes: number[]): NoteRange | null {
  return notes.length > 0 ? { low: Math.min(...notes), high: Math.max(...notes) } : null
}
