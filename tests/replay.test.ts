import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { replay } from '../src/recording/replay'

let log: string[] = []
const handlers = {
  onNoteOn: (midi: number) => void log.push(`on ${midi}`),
  onNoteOff: (midi: number) => void log.push(`off ${midi}`),
  onEnd: () => void log.push('end'),
}
const notes = [
  { midi: 60, start: 0, duration: 300 },
  { midi: 64, start: 100, duration: 300 },
]
const start = () => replay(notes, handlers, () => Date.now())

beforeEach(() => {
  log = []
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
})

test('notes come at their time, and then the end', () => {
  start()
  assert.deepEqual(log, [])
  mock.timers.tick(1)
  assert.deepEqual(log, ['on 60'])
  mock.timers.tick(100)
  assert.deepEqual(log.slice(1), ['on 64'])
  mock.timers.tick(200)
  assert.deepEqual(log.slice(2), ['off 60'])
  mock.timers.tick(100)
  assert.deepEqual(log.slice(3), ['off 64', 'end'])
})

test('stopping lets go of what is held, and nothing follows', () => {
  const stop = start()
  mock.timers.tick(150)
  stop()
  assert.deepEqual(log, ['on 60', 'on 64', 'off 60', 'off 64'])
  mock.timers.tick(1000)
  stop()
  assert.equal(log.length, 4)
})

test('after the page was frozen the take goes on, without a burst of missed notes', () => {
  let time = 0
  const many = Array.from({ length: 20 }, (_, i) => ({ midi: 60 + i, start: i * 200, duration: 100 }))
  replay(many, handlers, () => time)
  const pass = (ms: number) => {
    time += ms
    mock.timers.tick(ms)
  }
  pass(1)
  time += 60_000 // Frozen: time goes by, timers do not
  pass(100)
  assert.deepEqual(log, ['on 60', 'off 60'])
  pass(100)
  assert.deepEqual(log.slice(2), ['on 61'])
  pass(50) // A short delay is made up for
  pass(150)
  assert.deepEqual(log.slice(3), ['off 61', 'on 62'])
})
