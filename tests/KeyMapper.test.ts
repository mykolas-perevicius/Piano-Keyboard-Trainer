import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { keyMapper } from '../src/input/KeyMapper'
import { getScaleNotes, ROOT_NOTE_OPTIONS } from '../src/lessons/scales'

beforeEach(() => {
  keyMapper.setBaseMidi(48)
  keyMapper.setNumberRowMode('pentatonic')
  keyMapper.setTranspose(0)
})

test('unmapped keys and notes give null', () => {
  assert.equal(keyMapper.getMidiForCode('Enter'), null)
  assert.equal(keyMapper.getCodeForMidi(20), null)
  assert.equal(keyMapper.getLabelForMidi(20), null)
})

test('changing the base note moves keys and labels', () => {
  assert.equal(keyMapper.getLabelForMidi(60), 'D')
  keyMapper.setBaseMidi(60)
  assert.equal(keyMapper.getBaseMidi(), 60)
  assert.equal(keyMapper.getMidiForCode('KeyZ'), 60)
  assert.equal(keyMapper.getLabelForMidi(60), 'Z')
})

test('changing the number row mode keeps the letter rows', () => {
  keyMapper.setNumberRowMode('octave')
  assert.equal(keyMapper.getNumberRowMode(), 'octave')
  assert.equal(keyMapper.getMidiForCode('Backquote'), 78)
  assert.equal(keyMapper.getMidiForCode('KeyQ'), 68)
})

test('transpose applies both ways', () => {
  keyMapper.setTranspose(2)
  assert.equal(keyMapper.getTranspose(), 2)
  assert.equal(keyMapper.getMidiForCode('KeyZ'), 50)
  assert.equal(keyMapper.getCodeForMidi(50), 'KeyZ')
  assert.equal(keyMapper.isPlayable(48), false)
  assert.deepEqual(keyMapper.getPlayableRange(), { min: 50, max: 79 })
})

test('47 keys are mapped: 30 notes, 4 overlap keys, 13 number row keys', () => {
  const mappings = keyMapper.getAllMappings()
  assert.equal(mappings.length, 47)
  assert.deepEqual(mappings[0], { code: 'KeyZ', midi: 48, label: 'Z' })
})

test('with default settings the higher scales run past the last key', () => {
  // Why LessonPanel shows a hint and the on-screen piano counts in lessons
  const stuck = ROOT_NOTE_OPTIONS.filter(
    ({ midi }) => !getScaleNotes('major', midi).every((note) => keyMapper.isPlayable(note))
  )
  assert.deepEqual([stuck[0].name, stuck.length], ['F#4', 7])
  keyMapper.setNumberRowMode('octave')
  assert.ok(getScaleNotes('major', 72).every((note) => keyMapper.isPlayable(note)))
})
