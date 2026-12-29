import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { InputManager } from '../src/input/InputManager'
import { MidiInput, type MidiDevice } from '../src/input/MidiInput'

class FakeInput {
  id: string
  name: string | null
  state = 'connected'
  onmidimessage: ((event: { data: Uint8Array }) => void) | null = null
  isBusy = false
  constructor(id: string, name: string | null) {
    this.id = id
    this.name = name
  }
  async open() { if (this.isBusy) throw new Error('InvalidAccessError') }
  send(...bytes: number[]) { this.onmidimessage?.({ data: new Uint8Array(bytes) }) }
}

class FakeAccess {
  inputs = new Map<string, FakeInput>()
  onstatechange: (() => void) | null = null
  plugIn(input: FakeInput) {
    input.state = 'connected'
    this.inputs.set(input.id, input)
    this.onstatechange?.()
    this.onstatechange?.() // Opening the port brings another
  }
  /** Some browsers keep an unplugged one in the list */
  unplug(input: FakeInput, isKept = false) {
    input.state = 'disconnected'
    if (!isKept) this.inputs.delete(input.id)
    this.onstatechange?.()
  }
}

let log: string[]
let statuses: string[]
let devices: MidiDevice[]
let requests: number
let access: FakeAccess
let manager: InputManager
let midi: MidiInput

const setRequest = (requestMIDIAccess: unknown) =>
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { requestMIDIAccess } })

beforeEach(() => {
  log = []
  statuses = []
  devices = []
  requests = 0
  access = new FakeAccess()
  setRequest(async () => {
    requests++
    return access
  })
  const document = Object.assign(new EventTarget(), { hidden: false, activeElement: null })
  Object.assign(globalThis, { window: new EventTarget(), document })
  manager = new InputManager()
  manager.start({
    onNoteOn: (note, velocity) => log.push(`on ${note} ${velocity?.toFixed(2)}`),
    onNoteOff: (note) => log.push(`off ${note}`),
    onSustain: (down) => log.push(down ? 'pedal' : 'no pedal'),
  })
  midi = new MidiInput(manager, {
    onStatus: (status) => statuses.push(status),
    onDevices: (list) => (devices = list),
    onNote: () => {},
  })
})

afterEach(() => manager.stop())

async function connected(...inputs: FakeInput[]) {
  for (const input of inputs) access.inputs.set(input.id, input)
  await midi.connect()
  return inputs
}

test('the browser is asked once, and only to connect', async () => {
  assert.equal(requests, 0)
  await Promise.all([midi.connect(), midi.connect()])
  await midi.connect()
  assert.equal(requests, 1)
  assert.deepEqual(statuses, ['connecting', 'on'])
  assert.deepEqual(devices, [])
})

test('notes come with their velocity, on any channel', async () => {
  const [keys] = await connected(new FakeInput('a', 'Keys'))
  keys.send(0x90, 60, 127)
  keys.send(0x9f, 64, 32)
  keys.send(0x80, 60, 64)
  keys.send(0x9f, 64, 0) // A note on without velocity is a note off
  assert.deepEqual(log, ['on 60 1.00', 'on 64 0.25', 'off 60', 'off 64'])
})

test('the pedal sustains', async () => {
  const [keys] = await connected(new FakeInput('a', 'Keys'))
  keys.send(0xb0, 64, 127)
  keys.send(0x90, 60, 100)
  keys.send(0x80, 60, 0)
  keys.send(0xb0, 64, 90) // Half pedals send every value on the way
  assert.deepEqual(log, ['pedal', 'on 60 0.79'])
  keys.send(0xb0, 64, 10)
  assert.deepEqual(log.slice(2), ['no pedal', 'off 60'])
})

test('unplugging in the middle of a note lets go of it and of the pedal', async () => {
  for (const isKept of [false, true]) {
    const [keys, other] = await connected(new FakeInput('a', 'Keys'), new FakeInput('ab', 'Other'))
    access.onstatechange?.()
    keys.send(0xb0, 64, 127)
    keys.send(0x90, 60, 100)
    other.send(0x90, 67, 100)
    keys.send(0x90, 64, 100)
    keys.send(0x80, 64, 0)
    log = []
    access.unplug(keys, isKept)
    assert.deepEqual(log.sort(), ['no pedal', 'off 60', 'off 64'])
    assert.deepEqual(devices.map(({ name }) => name), ['Other'])

    // Plugged in again it plays, and once per key press
    log = []
    access.plugIn(keys)
    keys.send(0x90, 60, 127)
    keys.send(0x80, 60, 0)
    assert.deepEqual(log, ['on 60 1.00', 'off 60'])
    manager.releaseAllNotes()
    access.unplug(other)
  }
})

test('the same key on two keyboards sounds until both are up', async () => {
  const [a, b] = await connected(new FakeInput('a', 'A'), new FakeInput('b', 'B'))
  a.send(0x90, 60, 127)
  b.send(0x90, 60, 127)
  a.send(0x80, 60, 0)
  assert.equal(log.includes('off 60'), false)
  b.send(0x80, 60, 0)
  assert.equal(log.at(-1), 'off 60')
})

test('other messages, and notes that no piano has, are left alone', async () => {
  const [keys] = await connected(new FakeInput('a', null))
  for (const bytes of [[0xf8], [0xfe], [0xe0, 0, 64], [0xc0, 5], [0xb0, 1, 99], [0xd0, 80], [0x90, 5, 99], [0x90, 127, 99], [0x90], []]) {
    keys.send(...bytes)
  }
  assert.deepEqual(log, [])
  assert.equal(devices[0].name, 'MIDI keyboard')
})

test('all notes off means the notes of that channel', async () => {
  const [keys] = await connected(new FakeInput('a', 'Keys'))
  keys.send(0x90, 60, 127)
  keys.send(0x91, 64, 127)
  keys.send(0xb0, 123, 0)
  assert.deepEqual(log.slice(2), ['off 60'])
  assert.deepEqual(manager.getPressedNotes(), [64])
})

test('a keyboard that another program has taken is shown as such', async () => {
  const keys = new FakeInput('a', 'Keys')
  keys.isBusy = true
  await connected(keys)
  await new Promise((resolve) => setTimeout(resolve))
  assert.deepEqual(devices, [{ id: 'a', name: 'Keys', isBusy: true }])
})

test('without Web MIDI, permission or luck it says which, and can be tried again', async () => {
  setRequest(undefined)
  await midi.connect()
  const refuse = (name: string) => async () => {
    throw new DOMException('', name)
  }
  setRequest(refuse('NotAllowedError'))
  await midi.connect()
  setRequest(refuse('SecurityError'))
  await midi.connect()
  setRequest(refuse('OperationError'))
  await midi.connect()
  setRequest(async () => access)
  await midi.connect()
  assert.deepEqual(statuses.filter((status) => status !== 'connecting'), ['unsupported', 'denied', 'denied', 'failed', 'on'])
})
