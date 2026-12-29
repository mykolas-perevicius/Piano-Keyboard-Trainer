import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { audioEngine } from '../src/audio/AudioEngine'

// Just enough Web Audio to see which voices start and stop and where the volume goes
class FakeParam {
  value = 0
  setValueAtTime(value: number) { this.value = value }
  setTargetAtTime(value: number) { this.value = value }
  linearRampToValueAtTime(value: number) { this.value = value }
  cancelScheduledValues() {}
}
class FakeNode {
  type = ''
  gain = new FakeParam()
  frequency = new FakeParam()
  stopped = false
  connect() {}
  start() {}
  stop() { this.stopped = true }
}
const gains: FakeNode[] = []
class FakeAudioContext {
  state = 'running'
  destination = {}
  time = 0
  get currentTime() { return (this.time += 0.001) }
  createGain() {
    const node = new FakeNode()
    gains.push(node)
    return node
  }
  createOscillator() { return new FakeNode() }
}
Object.assign(globalThis, { AudioContext: FakeAudioContext })

await audioEngine.initialize()
const master = gains[0].gain

beforeEach(() => {
  audioEngine.panic()
  audioEngine.setVolume(0.7)
})

test('at most 16 voices, the oldest gives way', () => {
  for (let midi = 48; midi < 65; midi++) audioEngine.noteOn(midi)
  const active = audioEngine.getActiveNotes()
  assert.equal(active.length, 16)
  assert.equal(active.includes(48), false)
  assert.equal(active.includes(64), true)
})

test('panic stops everything', () => {
  audioEngine.noteOn(60)
  audioEngine.noteOn(64)
  audioEngine.panic()
  assert.deepEqual(audioEngine.getActiveNotes(), [])
})

test('chords are turned down as notes are added and back up as they stop', () => {
  audioEngine.noteOn(60)
  assert.equal(master.value, 0.7)
  audioEngine.noteOn(64)
  assert.ok(Math.abs(master.value - 0.7 * 0.85) < 1e-9)
  audioEngine.noteOff(64)
  assert.equal(master.value, 0.7)
})

test('moving the volume during a chord does not leave later notes quieter', () => {
  for (const midi of [60, 64, 67]) audioEngine.noteOn(midi)
  audioEngine.setVolume(0.5)
  for (const midi of [60, 64, 67]) audioEngine.noteOff(midi)
  assert.equal(master.value, 0.5)
})
