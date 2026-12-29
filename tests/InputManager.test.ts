import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { inputManager } from '../src/input/InputManager'
import { keyMapper } from '../src/input/KeyMapper'

let log: string[] = []
let win: EventTarget
let doc: EventTarget & { hidden: boolean; activeElement: unknown }

beforeEach(() => {
  log = []
  win = new EventTarget()
  doc = Object.assign(new EventTarget(), { hidden: false, activeElement: null })
  Object.assign(globalThis, { window: win, document: doc })
  keyMapper.setBaseMidi(48)
  keyMapper.setNumberRowMode('pentatonic')
  inputManager.start({
    onNoteOn: (midi) => log.push(`on ${midi}`),
    onNoteOff: (midi) => log.push(`off ${midi}`),
  })
})

afterEach(() => inputManager.stop())

function key(type: 'keydown' | 'keyup', code: string, init: Partial<KeyboardEvent> = {}) {
  const event = Object.assign(new Event(type, { cancelable: true }), { code, ...init })
  win.dispatchEvent(event)
  return event
}

// A focused element, as far as InputManager looks at it
const focused = (tagName: string, insideListbox = false) => ({
  tagName,
  isContentEditable: false,
  closest: () => (insideListbox ? {} : null),
})

test('press and release', () => {
  assert.equal(key('keydown', 'KeyZ').defaultPrevented, true)
  key('keyup', 'KeyZ')
  assert.deepEqual(log, ['on 48', 'off 48'])
})

test('key repeat plays nothing but is still kept from the browser', () => {
  key('keydown', 'Slash')
  const repeat = key('keydown', 'Slash', { repeat: true })
  assert.deepEqual(log, ['on 57'])
  assert.equal(repeat.defaultPrevented, true) // Firefox opens quick find on / and '
})

test('shortcuts, unmapped keys and typing in a field are left alone', () => {
  assert.equal(key('keydown', 'KeyC', { ctrlKey: true }).defaultPrevented, false)
  assert.equal(key('keydown', 'KeyR', { metaKey: true }).defaultPrevented, false)
  assert.equal(key('keydown', 'Enter').defaultPrevented, false)
  doc.activeElement = focused('INPUT')
  assert.equal(key('keydown', 'KeyZ').defaultPrevented, false)
  assert.deepEqual(log, [])
})

test('an open select list keeps its type-ahead', () => {
  doc.activeElement = focused('DIV', true)
  assert.equal(key('keydown', 'KeyC').defaultPrevented, false)
  assert.deepEqual(log, [])
})

test('mapped keys are claimed before a focused control sees them', () => {
  // A closed Radix select also does type-ahead, unless the event is prevented first
  const seen: boolean[] = []
  inputManager.stop()
  win.addEventListener('keydown', (event) => seen.push(event.defaultPrevented))
  inputManager.start({ onNoteOn: () => {}, onNoteOff: () => {} })
  key('keydown', 'KeyC')
  assert.deepEqual(seen, [true])
})

test('window blur and a hidden tab release held notes once', () => {
  key('keydown', 'KeyZ')
  key('keydown', 'KeyX')
  win.dispatchEvent(new Event('blur'))
  assert.deepEqual(log, ['on 48', 'on 49', 'off 48', 'off 49'])
  key('keyup', 'KeyZ')
  assert.equal(log.length, 4)

  key('keydown', 'KeyC')
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(log.slice(4), ['on 50', 'off 50'])
  assert.deepEqual(inputManager.getPressedNotes(), [])
})

test('changing the base note while a key is held does not leave the note stuck', () => {
  key('keydown', 'KeyZ')
  keyMapper.setBaseMidi(60)
  key('keyup', 'KeyZ')
  assert.deepEqual(log, ['on 48', 'off 48'])
})

test('changing the number row mode, then blur, releases what was played', () => {
  key('keydown', 'Digit3')
  keyMapper.setNumberRowMode('octave')
  assert.deepEqual(inputManager.getPressedNotes(), [55])
  win.dispatchEvent(new Event('blur'))
  assert.deepEqual(log, ['on 55', 'off 55'])
})

test('a note held on two overlap keys sounds until the last one is up', () => {
  key('keydown', 'Slash')
  key('keydown', 'Quote')
  key('keyup', 'Slash')
  assert.deepEqual(log, ['on 57', 'on 57'])
  assert.deepEqual(inputManager.getPressedNotes(), [57])
  key('keyup', 'Quote')
  assert.deepEqual(log, ['on 57', 'on 57', 'off 57'])
})
