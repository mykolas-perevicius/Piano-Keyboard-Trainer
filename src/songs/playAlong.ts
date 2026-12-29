import type { TakeNote } from '@/recording/take'
import type { SongNote } from './songs'

/**
 * Rules of playing along. The song moves at its tempo but waits at each note for
 * the right key, and jumps ahead when that key comes early, so it follows the
 * player at any speed. Points are for being close to the tempo.
 */

export type Timing = 'on-time' | 'close' | 'off'

export interface PlayAlongRun {
  index: number // Note to play next
  clock: number // Where the song is, in beats
  waited: number // Seconds spent waiting at that note
  fumbled: boolean // A wrong key was played since the last right one
  points: number
  wrong: number
  timings: Record<Timing, number>
  streak: number // Right notes in a row
  bestStreak: number
}

export interface PlayedNote {
  result: Timing | 'wrong' | 'ignored'
  done: boolean
  run: PlayAlongRun
}

/** Beats before the first note */
export const LEAD_IN = 3

export const MAX_POINTS = 100
const POINTS: Record<Timing, number> = { 'on-time': MAX_POINTS, close: 70, off: 40 }
const ON_TIME_SECONDS = 0.2
const CLOSE_SECONDS = 0.5

export function startRun(): PlayAlongRun {
  return {
    index: 0,
    clock: -LEAD_IN,
    waited: 0,
    fumbled: false,
    points: 0,
    wrong: 0,
    timings: { 'on-time': 0, close: 0, off: 0 },
    streak: 0,
    bestStreak: 0,
  }
}

/** Let time pass, up to the next note */
export function advanceRun(
  notes: SongNote[],
  run: PlayAlongRun,
  seconds: number,
  bpm: number
): PlayAlongRun {
  const next = notes[run.index]
  if (!next) return run
  const clock = run.clock + (seconds * bpm) / 60
  if (clock <= next.start) return { ...run, clock }
  return { ...run, clock: next.start, waited: run.waited + ((clock - next.start) * 60) / bpm }
}

export function playRunNote(
  notes: SongNote[],
  run: PlayAlongRun,
  midi: number,
  bpm: number
): PlayedNote {
  const note = notes[run.index]
  if (!note) return { result: 'ignored', done: true, run }
  if (midi !== note.midi) {
    return {
      result: 'wrong',
      done: false,
      run: { ...run, wrong: run.wrong + 1, fumbled: true, streak: 0 },
    }
  }

  const secondsOff = run.waited || ((note.start - run.clock) * 60) / bpm
  // The first note sets things off, so there is nothing to be late for
  const timing: Timing =
    run.index === 0 || secondsOff <= ON_TIME_SECONDS ? 'on-time' : secondsOff <= CLOSE_SECONDS ? 'close' : 'off'
  const streak = run.streak + 1
  const index = run.index + 1

  return {
    result: timing,
    done: index >= notes.length,
    run: {
      index,
      clock: note.start,
      waited: 0,
      fumbled: false,
      points: run.points + (run.fumbled ? POINTS.off : POINTS[timing]),
      wrong: run.wrong,
      timings: { ...run.timings, [timing]: run.timings[timing] + 1 },
      streak,
      bestStreak: Math.max(run.bestStreak, streak),
    },
  }
}

/** The song as a take, to listen to. A gap keeps repeated notes apart. */
export function toTakeNotes(notes: SongNote[], bpm: number): TakeNote[] {
  const beat = 60000 / bpm
  return notes.map(({ midi, start, beats }) => ({
    midi,
    start: start * beat,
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
