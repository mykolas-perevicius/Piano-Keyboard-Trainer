import type { TakeNote } from '@/recording/take'
import type { SongNote } from './songs'

/**
 * Rules of playing along. The song moves at its tempo but waits at each note for
 * the right key, and jumps ahead when that key comes early, so it follows the
 * player at any speed. Points are for being close to the tempo.
 *
 * A song that does not wait keeps to its tempo, and a note that is not played in
 * time is missed.
 */

export type Timing = 'on-time' | 'close' | 'off'

export interface PlayAlongRun {
  index: number // Note to play next. After the last one the run is over.
  clock: number // Where the song is, in beats
  waited: number // Seconds spent waiting at that note
  fumbled: boolean // A wrong key was played since the last right one
  points: number
  wrong: number
  timings: Record<Timing, number>
  streak: number // Right notes in a row
  bestStreak: number
  missed: number[] // Notes left out, or found only after a wrong key
}

export interface Pace {
  bpm: number
  waits: boolean
}

export interface PlayedNote {
  result: Timing | 'wrong' | 'ignored'
  run: PlayAlongRun
}

/** Beats before the first note */
export const LEAD_IN = 3

export const MAX_POINTS = 100
const POINTS: Record<Timing, number> = { 'on-time': MAX_POINTS, close: 70, off: 40 }
const ON_TIME_SECONDS = 0.2
const CLOSE_SECONDS = 0.5

/** Begin before the first note, which a part of a song has later than at 0 */
export function startRun(notes: SongNote[]): PlayAlongRun {
  return {
    index: 0,
    clock: (notes[0]?.start ?? 0) - LEAD_IN,
    waited: 0,
    fumbled: false,
    points: 0,
    wrong: 0,
    timings: { 'on-time': 0, close: 0, off: 0 },
    streak: 0,
    bestStreak: 0,
    missed: [],
  }
}

/** How late a note can be when the song does not wait, in seconds */
function getPatience(notes: SongNote[], index: number, bpm: number): number {
  const next = notes[index + 1]
  const gap = next ? ((next.start - notes[index].start) * 60) / bpm : Infinity
  return Math.max(ON_TIME_SECONDS, Math.min(gap, CLOSE_SECONDS))
}

/** Leave out the notes before the given one */
function skipTo(run: PlayAlongRun, index: number): PlayAlongRun {
  if (index === run.index) return run
  const skipped = Array.from({ length: index - run.index }, (_, i) => run.index + i)
  return { ...run, index, missed: [...run.missed, ...skipped], fumbled: false, streak: 0 }
}

/** Let time pass: up to the next note, or on past it when the song does not wait */
export function advanceRun(
  notes: SongNote[],
  run: PlayAlongRun,
  seconds: number,
  { bpm, waits }: Pace
): PlayAlongRun {
  const next = notes[run.index]
  if (!next) return run
  const clock = run.clock + (seconds * bpm) / 60
  if (!waits) {
    let index = run.index
    while (index < notes.length && ((clock - notes[index].start) * 60) / bpm > getPatience(notes, index, bpm)) index++
    return { ...skipTo(run, index), clock }
  }
  if (clock <= next.start) return { ...run, clock }
  return { ...run, clock: next.start, waited: run.waited + ((clock - next.start) * 60) / bpm }
}

export function playRunNote(
  notes: SongNote[],
  run: PlayAlongRun,
  midi: number,
  { bpm, waits }: Pace
): PlayedNote {
  if (run.index >= notes.length) return { result: 'ignored', run }
  const secondsUntil = (note: SongNote) => ((note.start - run.clock) * 60) / bpm

  let index = run.index
  if (!waits) {
    if (index === 0 && secondsUntil(notes[0]) > CLOSE_SECONDS) return { result: 'ignored', run } // Lead-in
    // A key that is not the next one may be the one after, with the next left out
    const isNear = (i: number) => i < notes.length && secondsUntil(notes[i]) <= CLOSE_SECONDS
    while (isNear(index) && notes[index].midi !== midi) index++
    if (!isNear(index)) index = run.index
  }

  const note = notes[index]
  if (midi !== note.midi) {
    // Once a wrong key was played while the song waits, the note counts as missed
    const missed = waits && !run.fumbled ? [...run.missed, index] : run.missed
    return {
      result: 'wrong',
      run: { ...run, wrong: run.wrong + 1, fumbled: true, streak: 0, missed },
    }
  }

  const secondsOff = run.waited || Math.abs(secondsUntil(note))
  // The first note sets things off if the song waits, so there is nothing to be late for
  const isOnTime = secondsOff <= ON_TIME_SECONDS || (waits && index === 0)
  const timing: Timing = isOnTime ? 'on-time' : secondsOff <= CLOSE_SECONDS ? 'close' : 'off'
  const { fumbled, points, timings, streak, bestStreak, ...rest } = skipTo(run, index)

  return {
    result: timing,
    run: {
      ...rest,
      index: index + 1,
      clock: waits ? note.start : run.clock,
      waited: 0,
      fumbled: false,
      points: points + (fumbled ? POINTS.off : POINTS[timing]),
      timings: { ...timings, [timing]: timings[timing] + 1 },
      streak: streak + 1,
      bestStreak: Math.max(bestStreak, streak + 1),
    },
  }
}

/** The song, or a part of it, as a take to listen to. A gap keeps repeated notes apart. */
export function toTakeNotes(notes: SongNote[], bpm: number): TakeNote[] {
  const beat = 60000 / bpm
  return notes.map(({ midi, start, beats }) => ({
    midi,
    start: (start - notes[0].start) * beat,
    duration: beats * beat * 0.9,
  }))
}

/** Points as a percentage of the most there were to get */
export function getScore(run: PlayAlongRun, noteCount: number): number {
  return noteCount > 0 ? Math.round((run.points / (noteCount * MAX_POINTS)) * 100) : 0
}

/** One to three stars for a finished song */
export function getStars(score: number): 1 | 2 | 3 {
  return score >= 90 ? 3 : score >= 65 ? 2 : 1
}
