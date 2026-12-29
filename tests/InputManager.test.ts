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
const focused = (tagName: string, insideListbox = false, tabbable = true) => ({
  tagName,
  isContentEditable: false,
  closest: () => (insideListbox ? {} : null),
  matches: (selector: string) => {
    assert.equal(selector, 'button:not([tabindex="-1"])')
    return tagName === 'BUTTON' && tabbable
  },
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

test('Space holds released notes until it is up', () => {
  assert.equal(key('keydown', 'Space').defaultPrevented, true) // Would scroll the page
  assert.equal(key('keydown', 'Space', { repeat: true }).defaultPrevented, true)
  key('keydown', 'KeyZ')
  key('keyup', 'KeyZ')
  key('keydown', 'KeyX')
  key('keyup', 'KeyX')
  key('keydown', 'KeyC')
  assert.deepEqual(log, ['on 48', 'on 49', 'on 50'])
  assert.deepEqual(inputManager.getPressedNotes(), [50])

  key('keyup', 'Space')
  assert.deepEqual(log.slice(3), ['off 48', 'off 49']) // C is still held
  key('keyup', 'KeyC')
  assert.deepEqual(log.slice(5), ['off 50'])
})

test('Space also holds a note that was already sounding', () => {
  key('keydown', 'KeyZ')
  key('keydown', 'Space')
  key('keyup', 'KeyZ')
  assert.deepEqual(log, ['on 48'])
  key('keyup', 'Space')
  assert.deepEqual(log, ['on 48', 'off 48'])
})

test('a sustained note played again ends first, and is then held by its key', () => {
  key('keydown', 'Space')
  key('keydown', 'Slash')
  key('keyup', 'Slash')
  key('keydown', 'Quote') // Same note on an overlap key
  assert.deepEqual(log, ['on 57', 'off 57', 'on 57'])
  key('keyup', 'Space')
  assert.equal(log.length, 3)
  key('keyup', 'Quote')
  assert.deepEqual(log.slice(3), ['off 57'])
})

test('blur and Stop All release sustained notes and the pedal', () => {
  const clear = [() => win.dispatchEvent(new Event('blur')), () => inputManager.releaseAllNotes()]
  for (const release of clear) {
    log = []
    key('keydown', 'Space')
    key('keydown', 'KeyZ')
    key('keyup', 'KeyZ')
    key('keydown', 'KeyX')
    release()
    assert.deepEqual(log.slice(0, 2), ['on 48', 'on 49'])
    assert.deepEqual(log.slice(2).sort(), ['off 48', 'off 49'])

    // Space is still down, but has to be pressed again
    key('keydown', 'Space', { repeat: true })
    key('keydown', 'KeyC')
    key('keyup', 'KeyC')
    key('keyup', 'Space')
    assert.deepEqual(log.slice(4), ['on 50', 'off 50'])
  }
})

test('Space is left to a focused button, a field and shortcuts', () => {
  const untouched = (init: Partial<KeyboardEvent> = {}) => {
    assert.equal(key('keydown', 'Space', init).defaultPrevented, false)
    log = []
    key('keydown', 'KeyZ')
    key('keyup', 'KeyZ')
    assert.deepEqual(log, ['on 48', 'off 48'])
    assert.equal(key('keyup', 'Space').defaultPrevented, false)
  }
  untouched({ ctrlKey: true })
  doc.activeElement = focused('BUTTON')
  untouched()
  doc.activeElement = focused('INPUT')
  assert.equal(key('keydown', 'Space').defaultPrevented, false)
})

test('Space sustains after a click on a piano key, which takes the focus', () => {
  doc.activeElement = focused('BUTTON', false, false)
  assert.equal(key('keydown', 'Space').defaultPrevented, true)
  key('keydown', 'KeyZ')
  key('keyup', 'KeyZ')
  assert.deepEqual(log, ['on 48'])
})

test('clicking a key that is also held on the keyboard does not cut its note short', () => {
  key('keydown', 'KeyZ')
  inputManager.press('pointer-1', 48)
  inputManager.release('pointer-1')
  assert.deepEqual(log, ['on 48', 'on 48'])
  key('keyup', 'KeyZ')
  assert.deepEqual(log.slice(2), ['off 48'])
})

test('two fingers hold a chord, and the pedal keeps it', () => {
  inputManager.press('pointer-1', 60)
  inputManager.press('pointer-2', 64)
  assert.deepEqual(inputManager.getPressedNotes(), [60, 64])
  inputManager.release('pointer-1')
  key('keydown', 'Space')
  inputManager.release('pointer-2')
  assert.deepEqual(log, ['on 60', 'on 64', 'off 60'])
  key('keyup', 'Space')
  assert.deepEqual(log.slice(3), ['off 64'])
})

test('a pointer let go after a blur, or never pressed, does nothing', () => {
  inputManager.press('pointer-1', 60)
  win.dispatchEvent(new Event('blur'))
  inputManager.release('pointer-1')
  inputManager.release('pointer-2')
  assert.deepEqual(log, ['on 60', 'off 60'])
})

test('nothing plays from the piano before the sound is on', () => {
  inputManager.stop()
  inputManager.press('pointer-1', 60)
  assert.deepEqual(log, [])
  assert.deepEqual(inputManager.getPressedNotes(), [])
})

test('a pointer that presses again without letting go leaves no stuck note', () => {
  inputManager.press('pointer-1', 60)
  inputManager.press('pointer-1', 62)
  inputManager.release('pointer-1')
  assert.deepEqual(log, ['on 60', 'off 60', 'on 62', 'off 62'])
})

test('the pedal stays down until everything that holds it has let go', () => {
  inputManager.stop()
  log = []
  inputManager.start({
    onNoteOn: (midi) => log.push(`on ${midi}`),
    onNoteOff: (midi) => log.push(`off ${midi}`),
    onSustain: (down) => log.push(`pedal ${down ? 'down' : 'up'}`),
  })
  inputManager.setSustain('button', true)
  key('keydown', 'KeyZ')
  key('keyup', 'KeyZ')
  key('keydown', 'Space') // Tapped while the button is held
  key('keyup', 'Space')
  assert.deepEqual(log, ['pedal down', 'on 48'])
  inputManager.setSustain('button', false)
  assert.deepEqual(log.slice(2), ['pedal up', 'off 48'])

  // Told of the end once, also when it is lifted by a blur
  inputManager.setSustain('button', true)
  win.dispatchEvent(new Event('blur'))
  inputManager.setSustain('button', false)
  assert.deepEqual(log.slice(4), ['pedal down', 'pedal up'])
})

test('a blur leaves alone what a MIDI keyboard holds, a hidden tab does not', () => {
  inputManager.press('midi-1/0/60', 60)
  inputManager.setSustain('midi-1/0/pedal', true)
  key('keydown', 'KeyZ')
  key('keyup', 'KeyZ')
  key('keydown', 'KeyX')
  win.dispatchEvent(new Event('blur'))
  assert.deepEqual(log, ['on 60', 'on 48', 'on 49']) // Its pedal still holds them
  inputManager.setSustain('midi-1/0/pedal', false)
  assert.deepEqual(log.slice(3), ['off 48', 'off 49'])
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(log.slice(5), ['off 60'])
})

test('Command lets go of the computer keys, whose release a Mac does not report', () => {
  key('keydown', 'Space')
  key('keydown', 'KeyZ')
  inputManager.press('pointer-1', 60)
  key('keydown', 'MetaLeft', { key: 'Meta', metaKey: true })
  assert.deepEqual(log, ['on 48', 'on 60', 'off 48'])
  key('keydown', 'KeyZ', { metaKey: true, repeat: true })
  assert.deepEqual(inputManager.getPressedNotes(), [60])
})

test('a key let go of is noticed even if a control keeps the event to itself', () => {
  const target = win
  let isCapture: unknown
  const add = target.addEventListener
  inputManager.stop()
  target.addEventListener = function (type: string, ...rest: [never, never]) {
    if (type === 'keyup') isCapture = rest[1]
    return add.call(this, type, ...rest)
  }
  inputManager.start({ onNoteOn: () => {}, onNoteOff: () => {} })
  assert.equal(isCapture, true)
})
