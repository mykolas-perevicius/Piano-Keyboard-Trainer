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
const advance = (run: PlayAlongRun, seconds: number, bpm = BPM) => advanceRun(notes, run, seconds, bpm)
const play = (run: PlayAlongRun, midi: number) => playRunNote(notes, run, midi, BPM)

/** Right after the first note, which was played on the beat */
const afterFirst = () => play(advance(startRun(), LEAD_IN), 60).run

test('the song leads in, then waits at the first note', () => {
  let run = startRun()
  run = advance(run, 1)
  assert.equal(run.clock, 1 - LEAD_IN)
  run = advance(run, 60)
  assert.equal(run.clock, 0)
  assert.equal(run.index, 0)
})

test('tempo sets how fast the song moves', () => {
  assert.equal(advance(startRun(), 1, 120).clock, 2 - LEAD_IN)
  assert.equal(advance(startRun(), 1, 30).clock, 0.5 - LEAD_IN)
})

test('the first note is never late', () => {
  const { result, run } = play(advance(startRun(), 60), 60)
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
  assert.equal(wrong.done, false)
  assert.deepEqual([wrong.run.index, wrong.run.wrong, wrong.run.streak], [1, 1, 0])

  const right = play(wrong.run, 62)
  assert.equal(right.run.points, 140)
  assert.equal(right.run.fumbled, false)
  assert.deepEqual([right.run.streak, right.run.bestStreak], [1, 1])
})

test('a perfect run ends with full score, and then ignores further notes', () => {
  let run = advance(startRun(), LEAD_IN)
  let done = false
  for (const { midi } of notes) {
    assert.equal(done, false)
    ;({ run, done } = play(run, midi))
    run = advance(run, 1)
  }
  assert.equal(done, true)
  assert.equal(getScore(run, notes.length), 100)
  assert.deepEqual(run.timings, { 'on-time': 4, close: 0, off: 0 })
  const extra = play(run, 60)
  assert.equal(extra.result, 'ignored')
  assert.equal(extra.run, run)
  assert.equal(advance(run, 1), run)
})

test('stars', () => {
  assert.deepEqual([100, 90, 89, 65, 64, 0].map(getStars), [3, 3, 2, 2, 1, 1])
  assert.equal(getScore(startRun(), 0), 0)
})
