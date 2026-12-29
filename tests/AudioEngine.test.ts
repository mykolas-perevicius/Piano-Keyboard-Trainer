import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { AudioEngine, audioEngine } from '../src/audio/AudioEngine'

// Just enough Web Audio to see which voices start and stop and where the volume goes
class FakeParam {
  value = 0
  setValueAtTime(value: number) { this.value = value }
  setTargetAtTime(value: number) { this.value = value }
  linearRampToValueAtTime(value: number) { this.value = value }
}
class FakeNode {
  type = ''
  gain = new FakeParam()
  frequency = new FakeParam()
  Q = new FakeParam()
  threshold = new FakeParam()
  knee = new FakeParam()
  ratio = new FakeParam()
  attack = new FakeParam()
  release = new FakeParam()
  curve: Float32Array | null = null
  buffer: unknown = null
  isStopped = false
  isConnected = false
  onended = () => {}
  connect(node: unknown) { this.isConnected = true; return node }
  disconnect() { this.isConnected = false }
  start() {}
  stop() { this.isStopped = true }
}
const gains: FakeNode[] = []
const oscillators: FakeNode[] = []
const strings: FakeNode[] = []
const filters: FakeNode[] = []
class FakeAudioContext {
  state = 'running'
  destination = {}
  time = 0
  calls: string[] = []
  isStuck = false // As Safari can be: said to run, with its clock standing still
  get currentTime() { return this.isStuck ? this.time : (this.time += 0.001) }
  createGain() { return add(gains) }
  createOscillator() { return add(oscillators) }
  createBufferSource() { return add(strings) }
  createBiquadFilter() { return add(filters) }
  createDynamicsCompressor() { return new FakeNode() }
  createWaveShaper() { return new FakeNode() }
  sampleRate = 8000 // Little to calculate
  createBuffer(_channels: number, length: number, rate: number) {
    return { duration: length / rate, getChannelData: () => new Float32Array(length) }
  }
  async resume() { this.calls.push('resume'); this.state = 'running'; this.isStuck = false }
  async suspend() { this.calls.push('suspend'); this.state = 'suspended' }
}
function add(nodes: FakeNode[]) {
  const node = new FakeNode()
  nodes.push(node)
  return node
}
Object.assign(globalThis, { AudioContext: FakeAudioContext })

const context = new FakeAudioContext()
audioEngine.initialize(context as unknown as AudioContext)
const [master, , chords] = gains.map(({ gain }) => gain)

beforeEach(() => {
  audioEngine.panic()
  audioEngine.setVolume(0.7)
  audioEngine.setSound('triangle')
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
  assert.equal(chords.value, 1)
  audioEngine.noteOn(64)
  assert.equal(chords.value, 0.85)
  audioEngine.noteOff(64)
  assert.equal(chords.value, 1)
  assert.equal(master.value, 0.7)
})

test('moving the volume during a chord does not leave later notes quieter', () => {
  for (const midi of [60, 64, 67]) audioEngine.noteOn(midi)
  audioEngine.setVolume(0.5)
  for (const midi of [60, 64, 67]) audioEngine.noteOff(midi)
  assert.equal(master.value * chords.value, 0.5)
})

test('a note that has ended leaves nothing connected', () => {
  gains.length = oscillators.length = 0
  audioEngine.noteOn(60)
  const nodes = [...gains, ...oscillators]
  assert.equal(nodes.every((node) => node.isConnected), true)
  audioEngine.noteOff(60)
  assert.equal(oscillators[0].isStopped, true)
  oscillators[0].onended()
  assert.equal(nodes.some((node) => node.isConnected), false)
})

test('a note gets the sound going again after an interruption, as on an iPhone', () => {
  context.calls = []
  audioEngine.noteOn(60)
  assert.deepEqual(context.calls, [])
  context.state = 'interrupted'
  audioEngine.noteOn(62)
  assert.deepEqual(context.calls, ['resume'])
})

test('a sound clock that stands still when the page comes back is restarted', async () => {
  context.calls = []
  await audioEngine.recover()
  assert.deepEqual(context.calls, [])
  context.isStuck = true
  await audioEngine.recover()
  assert.deepEqual(context.calls, ['suspend', 'resume'])
})

test('without a sound context nothing breaks', async () => {
  const engine = new AudioEngine()
  engine.noteOn(60)
  engine.noteOff(60)
  engine.panic()
  engine.wake()
  await engine.recover()
  assert.deepEqual(engine.getActiveNotes(), [])
})

test('a harder strike on the piano is louder and brighter', () => {
  audioEngine.setSound('piano')
  gains.length = filters.length = 0
  audioEngine.noteOn(60, 0.3)
  audioEngine.noteOn(62, 1)
  const [soft, , hard] = gains.map(({ gain }) => gain.value) // Each followed by its output
  assert.ok(hard > 3 * soft)
  assert.ok(filters[1].frequency.value > 2 * filters[0].frequency.value)
})

test('a piano note that has died away under the pedal no longer counts', () => {
  audioEngine.setSound('piano')
  strings.length = 0
  audioEngine.noteOn(60)
  audioEngine.noteOn(64)
  strings[0].onended()
  assert.deepEqual(audioEngine.getActiveNotes(), [64])

  // Not mixed up with the same key struck again in the meantime
  audioEngine.noteOn(64)
  strings[1].onended()
  assert.deepEqual(audioEngine.getActiveNotes(), [64])
})

test('the piano has more voices than the waves', () => {
  audioEngine.setSound('piano')
  for (let midi = 48; midi < 90; midi++) audioEngine.noteOn(midi)
  assert.equal(audioEngine.getActiveNotes().length, 32)
})
