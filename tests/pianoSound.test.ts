import assert from 'node:assert/strict'
import { test } from 'node:test'
import { midiToFrequency } from '../src/audio/midi'
import { bend } from '../src/audio/dynamics'
import { getPartialFrequency, PianoNotes, synthesizePianoNote } from '../src/audio/pianoSound'

const RATE = 22050

/** How much of a frequency there is in the first `seconds` */
function strength(samples: Float32Array, frequency: number, seconds = 1): number {
  const length = Math.min(samples.length, seconds * RATE)
  let re = 0
  let im = 0
  for (let i = 0; i < length; i++) {
    const window = 1 - Math.cos((2 * Math.PI * i) / length)
    re += samples[i] * window * Math.cos((2 * Math.PI * frequency * i) / RATE)
    im += samples[i] * window * Math.sin((2 * Math.PI * frequency * i) / RATE)
  }
  return Math.hypot(re, im)
}

const loudness = (samples: Float32Array, from: number, to: number) => {
  const part = samples.subarray(from * RATE, to * RATE)
  return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length)
}

test('every key is usable: finite, not too loud, from silence to silence', () => {
  for (let midi = 21; midi <= 120; midi += 3) {
    const samples = synthesizePianoNote(midi, RATE)
    const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0)
    assert.ok(peak > 0.4 && peak < 1.4, `peak ${peak} at ${midi}`) // NaN fails too
    assert.ok(Math.abs(samples[0]) < 1e-3 && Math.abs(samples[samples.length - 1]) < 1e-3, `ends at ${midi}`)
    // No jump at the start, which would click
    assert.ok(Math.abs(samples[5] - samples[4]) < 0.1, `start of ${midi}`)
    assert.ok(samples.length / RATE <= 6)
  }
})

test('keys are in tune', () => {
  for (const midi of [36, 48, 60, 69, 84, 96]) {
    const samples = synthesizePianoNote(midi, RATE)
    const frequency = midiToFrequency(midi)
    const cents = [-20, -10, 0, 10, 20].map((off) => strength(samples, frequency * 2 ** (off / 1200)))
    assert.equal(cents.indexOf(Math.max(...cents)), 2, `${midi}`)
  }
})

test('overtones lie a little further apart than exact multiples', () => {
  const f = midiToFrequency(60)
  assert.equal(getPartialFrequency(60, 1), f)
  for (const partial of [2, 4, 8]) {
    const ratio = getPartialFrequency(60, partial) / (f * partial)
    assert.ok(ratio > 1.0003 && ratio < 1.02, `${partial}: ${ratio}`)
  }
  const samples = synthesizePianoNote(60, RATE)
  const fifth = getPartialFrequency(60, 5)
  assert.ok(strength(samples, fifth) > strength(samples, f * 5))
  assert.ok(strength(samples, fifth) > 20 * strength(samples, f * 5.5)) // Overtones, not noise
})

test('a note dies away, and a high one faster than a low one', () => {
  const [low, high] = [36, 84].map((midi) => synthesizePianoNote(midi, RATE))
  const drop = (samples: Float32Array) => loudness(samples, 1, 1.2) / loudness(samples, 0, 0.2)
  assert.ok(drop(low) > 0.3 && drop(low) < 0.9, `low ${drop(low)}`)
  assert.ok(drop(high) < 0.2 && drop(high) > 0.001, `high ${drop(high)}`)
})

test('keys are kept, up to about 30 MB, the last used the longest', () => {
  let created = 0
  let seconds = 0
  const context = {
    sampleRate: 16000,
    createBuffer: (_channels: number, length: number, rate: number) => {
      created++
      seconds += length / rate
      return { duration: length / rate, getChannelData: () => new Float32Array(length) }
    },
  }
  const notes = new PianoNotes(context as unknown as BaseAudioContext)
  const first = notes.get(60)
  assert.equal(notes.get(60), first)
  assert.equal(created, 1)
  for (let midi = 21; seconds < 330; midi++) {
    notes.get(midi)
    notes.get(60) // In use all the time
  }
  const count = created
  assert.equal(notes.get(60), first)
  assert.equal(created, count)
  notes.get(21) // Gone, so made again
  assert.equal(created, count + 1)
})

test('the soft clip leaves normal levels alone and never reaches 1', () => {
  for (const level of [0, 0.3, -0.5, 0.7]) assert.equal(bend(level), level)
  let previous = 0
  for (let level = 0; level <= 4; level += 0.01) {
    assert.ok(bend(level) >= previous && bend(level) <= 1)
    previous = bend(level)
  }
  assert.ok(bend(1.2) < 0.99)
  assert.equal(bend(-2), -bend(2))
})
