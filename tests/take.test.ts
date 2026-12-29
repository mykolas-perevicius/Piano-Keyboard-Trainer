import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  decodeTake,
  encodeTake,
  getTakeEvents,
  getTakeLength,
  getTakeLink,
  MAX_TAKE_MS,
  MAX_TAKE_NOTES,
  readTakeLink,
  type TakeNote,
} from '../src/recording/take'

const take: TakeNote[] = [
  { midi: 60, start: 0, duration: 500 },
  { midi: 64, start: 0, duration: 2000 },
  { midi: 67, start: 1510, duration: 10 },
  { midi: 36, start: 60000, duration: 20000 },
  { midi: 120, start: 179000, duration: 1000 },
]

const code = (...bytes: number[]) =>
  Buffer.from(bytes).toString('base64url')

test('a take survives the way into a link and back', () => {
  const link = getTakeLink('https://example.com/piano/?a=1#old', take)
  assert.match(link, /^https:\/\/example\.com\/piano\/\?a=1#take=[\w-]+$/)
  assert.deepEqual(readTakeLink(new URL(link).hash), take)
})

test('times are rounded to 10 ms, without drifting', () => {
  const notes = Array.from({ length: 100 }, (_, i) => ({ midi: 60, start: i * 104, duration: 3 }))
  const decoded = decodeTake(encodeTake(notes))!
  assert.equal(decoded[99].start, 10300) // 10296
  assert.equal(decoded[99].duration, 10)
})

test('the longest take makes a link of at most 4,000 characters, which is read', () => {
  const step = Math.floor((MAX_TAKE_MS - 30000) / MAX_TAKE_NOTES / 10) * 10
  const notes = Array.from({ length: MAX_TAKE_NOTES }, (_, i) => ({
    midi: 48 + (i % 24),
    start: i * step,
    duration: 20000,
  }))
  const text = encodeTake(notes)
  assert.ok(text.length <= 4000, `${text.length}`)
  assert.deepEqual(decodeTake(text), notes)
})

test('an address without a take is no take, one with a bad one is an error', () => {
  assert.equal(readTakeLink(''), undefined)
  assert.equal(readTakeLink('#about'), undefined)
  assert.equal(readTakeLink('#take='), null)
  assert.equal(readTakeLink('#take=%3Cscript%3E'), null)
})

test('anything but a whole, sensible take is refused', () => {
  assert.deepEqual(decodeTake(code(1, 0, 60, 50)), [{ midi: 60, start: 0, duration: 500 }])
  const bad = {
    'no notes': code(1),
    'another version': code(2, 0, 60, 50),
    'cut off after the gap': code(1, 0),
    'cut off after the key': code(1, 0, 60),
    'cut off in a number': code(1, 0, 60, 200),
    'an endless number': code(1, 255, 255, 255, 255, 1, 60, 50),
    'a key below the piano': code(1, 0, 35, 50),
    'a key above the piano': code(1, 0, 121, 50),
    'a note without length': code(1, 0, 60, 0),
    'a note past the longest time': code(1, 255, 255, 5, 60, 50),
    'too many notes': code(1, ...Array.from({ length: MAX_TAKE_NOTES + 1 }, () => [0, 60, 1]).flat()),
    'other characters': 'AQA8 Mg',
    padding: 'AQA8Mg==',
    'far too long': 'A'.repeat(1_000_000),
  }
  for (const [name, text] of Object.entries(bad)) assert.equal(decodeTake(text), null, name)
})

test('random text never throws, and gives only playable notes', () => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 5000; i++) {
    const length = 1 + Math.floor(random() * 40)
    const text = 'AQ' + Array.from({ length }, () => alphabet[Math.floor(random() * 64)]).join('')
    for (const { midi, start, duration } of decodeTake(text) ?? []) {
      assert.ok(midi >= 36 && midi <= 120 && start >= 0 && duration > 0)
      assert.ok(start + duration <= MAX_TAKE_MS)
    }
  }
})

test('events are in order, with releases first', () => {
  const events = getTakeEvents([
    { midi: 60, start: 0, duration: 100 },
    { midi: 62, start: 100, duration: 50 },
  ])
  assert.deepEqual(
    events.map(({ at, midi, on }) => `${at} ${on ? 'on' : 'off'} ${midi}`),
    ['0 on 60', '100 off 60', '100 on 62', '150 off 62']
  )
})

test('a note played again before its end is let go of first, and none gets stuck', () => {
  const events = getTakeEvents([
    { midi: 60, start: 0, duration: 500 },
    { midi: 60, start: 200, duration: 100 },
    { midi: 60, start: 200, duration: 50 },
  ])
  const last = events[events.length - 1]
  assert.deepEqual(last, { at: 250, midi: 60, on: false })
  assert.equal(events.filter(({ at, on }) => at === 500 && !on).length, 0)
})

test('length of a take', () => {
  assert.equal(getTakeLength(take), 180000)
  assert.equal(getTakeLength([]), 0)
})
