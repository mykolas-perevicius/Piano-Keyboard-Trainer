import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBlackKey, midiToNoteName } from '../src/audio/midi'
import { NUMBER_ROW } from '../src/input/keymaps'
import { keyMapper } from '../src/input/KeyMapper'
import {
  getKeyPosition,
  getNoteRange,
  getPianoView,
  getShiftTo,
  PIANO_HIGH,
  PIANO_LOW,
  type PianoViewOptions,
} from '../src/lib/pianoLayout'

const view = (width: number, options: Partial<PianoViewOptions> = {}) =>
  getPianoView({ width, baseMidi: 48, octaveShift: 0, ...options })
const names = ({ low, high }: { low: number; high: number }) => `${midiToNoteName(low)}-${midiToNoteName(high)}`

const PHONE = 342
const DESKTOP = 872

test('three octaves on a desktop, two on a phone on its side, one upright', () => {
  assert.equal(names(view(DESKTOP)), 'C3-C6')
  assert.equal(names(view(780)), 'C3-C5')
  assert.equal(names(view(PHONE)), 'C4-C5')
})

test('keys fill the width and stay wide enough to hit', () => {
  for (const width of [300, PHONE, 420, 600, 780, DESKTOP]) {
    assert.ok(view(width).keyWidth >= 37, `${width}`)
  }
  assert.equal(view(PHONE).keyWidth, PHONE / 8)
  assert.equal(view(5000).keyWidth, 60)
})

test('the octave buttons move the view, up to the ends of the piano', () => {
  assert.equal(names(view(PHONE, { octaveShift: 1 })), 'C5-C6')
  assert.equal(names(view(DESKTOP, { octaveShift: -1 })), 'C2-C5')
  assert.equal(names(view(DESKTOP, { octaveShift: -9 })), 'A0-A3')
  assert.equal(names(view(DESKTOP, { octaveShift: 9 })), 'C6-C9')
  assert.equal(names(view(PHONE, { octaveShift: 9 })), 'C8-C9')
})

test('the view moves to any key, and not during a lesson', () => {
  const options = { baseMidi: 48, octaveShift: 0 }
  for (const width of [PHONE, 780, DESKTOP]) {
    for (let midi = PIANO_LOW; midi <= PIANO_HIGH; midi++) {
      const { low, high } = view(width, { octaveShift: getShiftTo({ ...options, width }, midi) })
      assert.ok(low <= midi && high >= midi, `${midiToNoteName(midi)} on ${width}px`)
    }
  }
  assert.equal(getShiftTo({ ...options, width: DESKTOP }, 60), 0)
  assert.equal(getShiftTo({ ...options, width: PHONE, range: { low: 60, high: 72 } }, 30), 0)
})

test('every key of the computer keyboard is on the piano', () => {
  for (const base of [36, 48, 60, 72]) {
    for (const mode of ['octave', 'major', 'pentatonic'] as const) {
      keyMapper.setBaseMidi(base)
      keyMapper.setNumberRowMode(mode)
      for (const code of ['KeyZ', 'KeyP', ...NUMBER_ROW]) {
        const midi = keyMapper.getMidiForCode(code)!
        assert.ok(midi >= PIANO_LOW && midi <= PIANO_HIGH, `${base} ${mode} ${code}`)
      }
    }
  }
})

test('a view that already shows the lesson stays put', () => {
  const range = { low: 60, high: 72 }
  assert.deepEqual(view(DESKTOP, { range }), view(DESKTOP))
  assert.deepEqual(view(PHONE, { range }), view(PHONE))
})

test('every one-octave lesson fits on a phone at once', () => {
  for (let low = 48; low <= 72; low++) {
    const { low: first, high: last, keyWidth } = view(PHONE, { range: { low, high: low + 12 } })
    assert.ok(first <= low && last >= low + 12, midiToNoteName(low))
    assert.ok(!isBlackKey(first) && !isBlackKey(last))
    assert.ok(keyWidth >= 30)
  }
})

test('a range too wide for the screen is shown a page at a time', () => {
  const range = { low: 48, high: 84 }
  assert.equal(names(view(PHONE, { range, focusNote: 48 })), 'C3-C4')
  assert.equal(names(view(PHONE, { range, focusNote: 61 })), 'C4-C5')
  assert.equal(names(view(PHONE, { range, focusNote: 84 })), 'C5-C6')
  for (let focusNote = 48; focusNote <= 84; focusNote++) {
    const page = view(PHONE, { range, focusNote })
    assert.ok(page.low <= focusNote && page.high >= focusNote)
  }
})

test('keys sit side by side, black ones between the white', () => {
  const at = (midi: number) => getKeyPosition(midi, { low: 60, high: 72, keyWidth: 48 })
  assert.deepEqual(at(60), { left: 0, width: 48 })
  assert.deepEqual(at(62), { left: 48, width: 48 })
  assert.deepEqual(at(61), { left: 32, width: 32 }) // Centred on 48
  assert.deepEqual(at(66), { left: 4 * 48 - 16, width: 32 })
  // Starting on another note than C
  assert.deepEqual(getKeyPosition(57, { low: 55, high: 67, keyWidth: 30 }).left, 30)
})

test('the range of a sequence', () => {
  assert.deepEqual(getNoteRange([62, 60, 67]), { low: 60, high: 67 })
  assert.equal(getNoteRange([]), null)
})
