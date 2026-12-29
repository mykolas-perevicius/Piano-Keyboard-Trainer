import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BOTTOM_ROW,
  buildCodeToMidiMap,
  buildMidiToCodeMap,
  codeToLabel,
  generateChromaticKeymap,
  generateNumberRowKeymap,
  MIDDLE_ROW,
  NUMBER_ROW,
  TOP_ROW,
} from '../src/input/keymaps'

const chromatic = buildCodeToMidiMap(generateChromaticKeymap(48))

test('three rows give 30 consecutive notes', () => {
  const notes = [...BOTTOM_ROW, ...MIDDLE_ROW, ...TOP_ROW].map((code) => chromatic.get(code))
  assert.deepEqual(notes, Array.from({ length: 30 }, (_, i) => 48 + i))
})

test('README examples: Z = C3, A = A#3, Q = G#4', () => {
  assert.equal(chromatic.get('KeyZ'), 48)
  assert.equal(chromatic.get('KeyA'), 58)
  assert.equal(chromatic.get('KeyQ'), 68)
})

test('overlap keys repeat the end of the row below', () => {
  assert.equal(chromatic.get('BracketLeft'), chromatic.get('KeyK'))
  assert.equal(chromatic.get('BracketRight'), chromatic.get('KeyL'))
  assert.equal(chromatic.get('Backslash'), chromatic.get('Semicolon'))
  assert.equal(chromatic.get('Quote'), chromatic.get('Slash'))
})

test('number row modes', () => {
  const offsets = (mode: Parameters<typeof generateNumberRowKeymap>[1]) =>
    generateNumberRowKeymap(48, mode).map(({ midi }) => midi - 48)
  assert.deepEqual(offsets('pentatonic'), [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28])
  assert.deepEqual(offsets('major'), [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21])
  assert.deepEqual(offsets('octave'), Array.from({ length: 13 }, (_, i) => 30 + i))
  assert.equal(NUMBER_ROW.length, 13)
})

test('a note on several keys is labelled with its main row key', () => {
  const midiToCode = buildMidiToCodeMap(generateChromaticKeymap(48))
  assert.equal(midiToCode.get(57), 'Slash')
  assert.equal(midiToCode.get(65), 'KeyK')
})

test('key labels', () => {
  assert.deepEqual(['KeyQ', 'Digit7', 'Quote', 'Backslash', 'Backquote', 'Tab'].map(codeToLabel), [
    'Q', '7', "'", '\\', '`', 'Tab',
  ])
})
