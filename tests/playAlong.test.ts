import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseMelody } from '../src/songs/songs'
import {
  advanceRun,
  getScore,
  getStars,
  LEAD_IN,
  playRunNote,
  startRun,
  type PlayAlongRun,
} from '../src/songs/playAlong'

const BPM = 60 // A beat is a second
const notes = parseMelody('C4 D4 E4 F4')
const advance = (run: PlayAlongRun, seconds: number, bpm = BPM) => advanceRun(notes, run, seconds, { bpm, waits: true })
const play = (run: PlayAlongRun, midi: number) => playRunNote(notes, run, midi, { bpm: BPM, waits: true })

/** Right after the first note, which was played on the beat */
const afterFirst = () => play(advance(startRun(notes), LEAD_IN), 60).run

test('the song leads in, then waits at the first note', () => {
  let run = startRun(notes)
  run = advance(run, 1)
  assert.equal(run.clock, 1 - LEAD_IN)
  run = advance(run, 60)
  assert.equal(run.clock, 0)
  assert.equal(run.index, 0)
})

test('tempo sets how fast the song moves', () => {
  assert.equal(advance(startRun(notes), 1, 120).clock, 2 - LEAD_IN)
  assert.equal(advance(startRun(notes), 1, 30).clock, 0.5 - LEAD_IN)
})

test('the first note is never late', () => {
  const { result, run } = play(advance(startRun(notes), 60), 60)
  assert.equal(result, 'on-time')
  assert.equal(run.points, 100)
})

test('points depend on how far off the beat a note is, early or late', () => {
  const at = (seconds: number) => play(advance(afterFirst(), seconds), 62)
  assert.deepEqual(
    [0.2, 0.6, 0.9, 1, 1.1, 1.4, 5].map((seconds) => at(seconds).result),
    ['off', 'close', 'on-time', 'on-time', 'on-time', 'close', 'off']
  )
  assert.equal(at(1).run.points, 200)
  assert.equal(at(1.4).run.points, 170)
  assert.equal(at(5).run.points, 140)
})

test('waiting counts in seconds at any tempo, in however many steps', () => {
  let run = afterFirst()
  for (let i = 0; i < 80; i++) run = advance(run, 0.03, 30) // 2.4 s, the note is due after 2
  assert.equal(run.clock, 1)
  assert.ok(Math.abs(run.waited - 0.4) < 1e-9)
})

test('an early note takes the song along', () => {
  const { run } = play(advance(afterFirst(), 0.5), 62)
  assert.equal(run.clock, 1)
  assert.equal(run.waited, 0)
})

test('a wrong key does not move the song, ends the streak and costs points', () => {
  const wrong = play(advance(afterFirst(), 1), 61)
  assert.equal(wrong.result, 'wrong')
  assert.deepEqual(wrong.run.missed, [1])
  assert.deepEqual([wrong.run.index, wrong.run.wrong, wrong.run.streak], [1, 1, 0])

  assert.deepEqual(play(wrong.run, 63).run.missed, [1]) // Once, however many wrong keys

  const right = play(wrong.run, 62)
  assert.equal(right.run.points, 140)
  assert.equal(right.run.fumbled, false)
  assert.deepEqual([right.run.streak, right.run.bestStreak], [1, 1])
})

test('a perfect run ends with full score, and then ignores further notes', () => {
  let run = advance(startRun(notes), LEAD_IN)
  for (const { midi } of notes) {
    run = play(run, midi).run
    run = advance(run, 1)
  }
  assert.equal(run.index, notes.length)
  assert.deepEqual(run.missed, [])
  assert.equal(getScore(run, notes.length), 100)
  assert.deepEqual(run.timings, { 'on-time': 4, close: 0, off: 0 })
  const extra = play(run, 60)
  assert.equal(extra.result, 'ignored')
  assert.equal(extra.run, run)
  assert.equal(advance(run, 1), run)
})

test('stars', () => {
  assert.deepEqual([100, 90, 89, 65, 64, 0].map(getStars), [3, 3, 2, 2, 1, 1])
  assert.equal(getScore(startRun(notes), 0), 0)
})

// Without waiting for the player

const steady = { bpm: BPM, waits: false }
const go = (run: PlayAlongRun, seconds: number) => advanceRun(notes, run, seconds, steady)
const hit = (run: PlayAlongRun, midi: number) => playRunNote(notes, run, midi, steady)

test('a song that does not wait goes on past the notes that are left out', () => {
  let run = go(startRun(notes), LEAD_IN + 0.4)
  assert.equal(run.index, 0) // Not too late yet
  run = go(run, 0.2)
  assert.deepEqual([run.index, run.missed, run.clock.toFixed(2)], [1, [0], '0.60'])
  run = go(run, 100) // In one step
  assert.equal(run.index, 4)
  assert.deepEqual(run.missed, [0, 1, 2, 3])
  assert.equal(getScore(run, notes.length), 0)
  assert.equal(go(run, 1), run)
})

test('it keeps its tempo, whether a note is early or late', () => {
  const early = hit(go(startRun(notes), LEAD_IN - 0.3), 60)
  assert.equal(early.result, 'close')
  assert.equal(early.run.clock.toFixed(2), '-0.30')
  const late = hit(go(early.run, 1.45), 62) // Due at 1, played at 1.15
  assert.equal(late.result, 'on-time')
  assert.equal(late.run.clock.toFixed(2), '1.15')
})

test('the note after a missing one is taken for what it is', () => {
  let { run } = hit(go(startRun(notes), LEAD_IN), 60)
  run = go(run, 1.45) // D is due at 1 and was not played, E at 2 is not near yet
  assert.equal(hit(run, 64).result, 'wrong')
  const next = hit(go(run, 0.05), 64)
  assert.equal(next.result, 'close')
  assert.deepEqual([next.run.index, next.run.missed], [3, [1]])
  assert.equal(next.run.streak, 1)
})

test('keys pressed while the song leads in do not count, wrong ones later do', () => {
  const run = go(startRun(notes), 1)
  assert.deepEqual(hit(run, 65), { result: 'ignored', run })
  const wrong = hit(go(startRun(notes), LEAD_IN), 61)
  assert.equal(wrong.result, 'wrong')
  assert.equal(wrong.run.wrong, 1)
  assert.deepEqual(wrong.run.missed, []) // It can still be played
  assert.equal(hit(wrong.run, 60).run.points, 40)
})

test('fast notes are over when the next one is due', () => {
  const fast = parseMelody('C4:.25 D4:.25 E4:.25 F4')
  const run = advanceRun(fast, startRun(fast), LEAD_IN + 0.3, steady)
  assert.deepEqual([run.index, run.missed], [1, [0]])
})

test('a part of a song leads in to its own first note', () => {
  const part = notes.slice(2)
  assert.equal(startRun(part).clock, 2 - LEAD_IN)
})
