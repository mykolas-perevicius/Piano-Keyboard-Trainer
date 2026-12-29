import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { decodeTake, encodeTake, MAX_TAKE_MS, MAX_TAKE_NOTES } from '../src/recording/take'
import { TakeRecorder } from '../src/recording/TakeRecorder'

let recorder: TakeRecorder

beforeEach(() => {
  recorder = new TakeRecorder()
  recorder.start()
})

test('time starts at the first note', () => {
  assert.equal(recorder.getLength(5000), 0)
  recorder.noteOn(60, 5000)
  recorder.noteOn(64, 5100)
  recorder.noteOff(60, 5400)
  recorder.noteOff(64, 5300)
  assert.equal(recorder.getLength(6000), 1000)
  assert.deepEqual(recorder.finish(9000), [
    { midi: 60, start: 0, duration: 400 },
    { midi: 64, start: 100, duration: 200 },
  ])
})

test('notes still held at the end last until then', () => {
  recorder.noteOn(60, 0)
  assert.deepEqual(recorder.finish(700), [{ midi: 60, start: 0, duration: 700 }])
})

test('a note started on a second key ends the first one', () => {
  recorder.noteOn(57, 0)
  recorder.noteOn(57, 100)
  recorder.noteOff(57, 300)
  assert.deepEqual(recorder.finish(500), [
    { midi: 57, start: 0, duration: 100 },
    { midi: 57, start: 100, duration: 200 },
  ])
})

test('nothing is noted down unless recording, and each take starts empty', () => {
  recorder.noteOn(60, 0)
  assert.equal(recorder.finish(100).length, 1)
  recorder.noteOn(62, 200)
  recorder.start()
  recorder.noteOff(62, 300) // Held since before the start
  assert.deepEqual(recorder.finish(400), [])
})

test('what fits in a recording also fits in a link', () => {
  for (let i = 0; i < MAX_TAKE_NOTES + 5; i++) {
    recorder.noteOn(60 + (i % 12), i * 50)
    recorder.noteOff(60 + (i % 12), i * 50 + 40)
  }
  assert.equal(recorder.isFull(30000), true)
  let notes = recorder.finish(30000)
  assert.equal(notes.length, MAX_TAKE_NOTES)
  assert.deepEqual(decodeTake(encodeTake(notes)), notes)

  recorder.start()
  recorder.noteOn(60, 0)
  assert.equal(recorder.isFull(MAX_TAKE_MS / 2), false)
  assert.equal(recorder.isFull(MAX_TAKE_MS), true)
  recorder.noteOn(62, MAX_TAKE_MS)
  notes = recorder.finish(MAX_TAKE_MS * 2) // The page was in the background
  assert.equal(notes.length, 1)
  assert.ok(decodeTake(encodeTake(notes)))
})
