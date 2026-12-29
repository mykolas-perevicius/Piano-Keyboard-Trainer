import assert from 'node:assert/strict'
import { test } from 'node:test'
import { midiToNoteName } from '../src/audio/midi'
import { getScaleNotes, ROOT_NOTE_OPTIONS, SCALE_LIST, SCALES } from '../src/lessons/scales'

test('there are 8 scales, keyed by their own id', () => {
  assert.equal(SCALE_LIST.length, 8)
  for (const [id, scale] of Object.entries(SCALES)) assert.equal(scale.id, id)
})

test('every scale rises from the root to the octave', () => {
  for (const { id, intervals } of SCALE_LIST) {
    assert.equal(intervals[0], 0, id)
    assert.equal(intervals.at(-1), 12, id)
    for (let i = 1; i < intervals.length; i++) assert.ok(intervals[i] > intervals[i - 1], id)
  }
})

test('scale notes', () => {
  const names = (id: Parameters<typeof getScaleNotes>[0], root: number) =>
    getScaleNotes(id, root).map(midiToNoteName).join(' ')
  assert.equal(names('major', 60), 'C4 D4 E4 F4 G4 A4 B4 C5')
  assert.equal(names('natural_minor', 57), 'A3 B3 C4 D4 E4 F4 G4 A4')
  assert.equal(names('harmonic_minor', 57), 'A3 B3 C4 D4 E4 F4 G#4 A4')
  assert.equal(names('melodic_minor', 57), 'A3 B3 C4 D4 E4 F#4 G#4 A4')
  assert.equal(names('pentatonic_major', 60), 'C4 D4 E4 G4 A4 C5')
  assert.equal(names('pentatonic_minor', 57), 'A3 C4 D4 E4 G4 A4')
  assert.equal(names('blues', 57), 'A3 C4 D4 D#4 E4 G4 A4')
  assert.equal(getScaleNotes('chromatic', 60).length, 13)
})

test('25 root notes, C3 to C5, with matching names', () => {
  assert.equal(ROOT_NOTE_OPTIONS.length, 25)
  ROOT_NOTE_OPTIONS.forEach(({ midi, name }, i) => {
    assert.equal(midi, 48 + i)
    assert.equal(name, midiToNoteName(midi))
  })
})
