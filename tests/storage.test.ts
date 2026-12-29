import assert from 'node:assert/strict'
import { beforeEach, test, type TestContext } from 'node:test'
import { loadSettings, saveSettings, type StoredSettings } from '../src/lib/storage'

const KEY = 'piano-trainer-settings-v1'
const items = new Map<string, string>()

beforeEach(() => {
  items.clear()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    },
  })
})

const defaults: StoredSettings = {
  anchorMidi: 48,
  volume: 0.7,
  waveform: 'triangle',
  showNoteLabels: true,
  showKeyLabels: true,
  advanceOnWrong: false,
  lessonMode: 'ascending',
  numberRowMode: 'pentatonic',
}

test('defaults when nothing is stored', () => {
  assert.deepEqual(loadSettings(), defaults)
})

test('saved settings come back', () => {
  const settings: StoredSettings = {
    anchorMidi: 60,
    volume: 0,
    waveform: 'sine',
    showNoteLabels: false,
    showKeyLabels: false,
    advanceOnWrong: true,
    lessonMode: 'random',
    numberRowMode: 'octave',
  }
  saveSettings(settings)
  assert.deepEqual(loadSettings(), settings)
})

test('missing fields fall back to the defaults', () => {
  items.set(KEY, '{"volume":0.2}')
  assert.deepEqual(loadSettings(), { ...defaults, volume: 0.2 })
})

test('unusable fields fall back to the defaults, the rest is kept', () => {
  items.set(
    KEY,
    JSON.stringify({ anchorMidi: '60', volume: null, waveform: 'noise', numberRowMode: 'dorian', lessonMode: 'sideways', showKeyLabels: false })
  )
  assert.deepEqual(loadSettings(), { ...defaults, showKeyLabels: false })
})

test('broken JSON or blocked storage does not throw', (t: TestContext) => {
  const warn = t.mock.method(console, 'warn', () => {})
  items.set(KEY, '{oops')
  assert.deepEqual(loadSettings(), defaults)

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked')
    },
  })
  assert.deepEqual(loadSettings(), defaults)
  saveSettings(defaults)
  assert.equal(warn.mock.callCount(), 3)
})
