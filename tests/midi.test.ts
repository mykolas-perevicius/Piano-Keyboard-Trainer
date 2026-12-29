import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  countWhiteKeys,
  getNoteColor,
  getWhiteKeyIndex,
  isBlackKey,
  midiToFrequency,
  midiToNoteName,
  midiToNoteNameOnly,
} from '../src/audio/midi'

test('A4 is 440 Hz and an octave doubles the frequency', () => {
  assert.equal(midiToFrequency(69), 440)
  assert.equal(midiToFrequency(81), 880)
  assert.ok(Math.abs(midiToFrequency(60) - 261.6256) < 0.001)
})

test('note names follow middle C = C4 = 60', () => {
  assert.equal(midiToNoteName(60), 'C4')
  assert.equal(midiToNoteName(61), 'C#4')
  assert.equal(midiToNoteName(48), 'C3')
  assert.equal(midiToNoteName(59), 'B3')
  assert.equal(midiToNoteName(0), 'C-1')
  assert.equal(midiToNoteNameOnly(70), 'A#')
})

test('black and white keys', () => {
  const black = Array.from({ length: 12 }, (_, i) => 60 + i).filter(isBlackKey)
  assert.deepEqual(black, [61, 63, 66, 68, 70])
  assert.equal(getNoteColor(64), 'white')
})

test('white key index within the octave', () => {
  assert.deepEqual([60, 62, 64, 65, 67, 69, 71].map(getWhiteKeyIndex), [0, 1, 2, 3, 4, 5, 6])
  assert.equal(getWhiteKeyIndex(61), -1)
})

test('white keys in a range, ends included', () => {
  assert.equal(countWhiteKeys(48, 84), 22) // the displayed piano, C3 to C6
  assert.equal(countWhiteKeys(61, 61), 0)
})

test('white keys up to a black key give the boundary it sits on', () => {
  // Piano.tsx places black keys with this
  assert.deepEqual(
    [49, 51, 54, 56, 58, 61].map((midi) => countWhiteKeys(48, midi)),
    [1, 2, 4, 5, 6, 8]
  )
})
