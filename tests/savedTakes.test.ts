import assert from 'node:assert/strict'
import { beforeEach, test, type TestContext } from 'node:test'
import { addTake, loadTakes, MAX_SAVED_TAKES, saveTakes, type SavedTake } from '../src/lib/savedTakes'
import { encodeTake } from '../src/recording/take'

const KEY = 'piano-trainer-takes-v1'
const items = new Map<string, string>()
const notes = [{ midi: 60, start: 0, duration: 500 }]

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

test('takes come back after a reload', () => {
  assert.deepEqual(loadTakes(), [])
  const takes = addTake(addTake([], notes), [{ midi: 62, start: 0, duration: 100 }])
  saveTakes(takes)
  assert.deepEqual(loadTakes(), takes)
  assert.deepEqual(takes.map(({ number }) => number), [1, 2])
})

test('the oldest take makes room, and numbers go on', () => {
  let takes: SavedTake[] = []
  for (let i = 0; i < MAX_SAVED_TAKES + 2; i++) takes = addTake(takes, notes)
  assert.deepEqual(takes.map(({ number }) => number), [3, 4, 5, 6, 7])
  takes = addTake(takes.filter(({ number }) => number !== 5), notes)
  assert.deepEqual(takes.map(({ number }) => number), [3, 4, 6, 7, 8])
})

test('unusable stored takes are left out', (t: TestContext) => {
  t.mock.method(console, 'warn', () => {})
  const code = encodeTake(notes)
  items.set(KEY, JSON.stringify([{ number: 1, code }, { number: 'x', code }, { number: 2, code: '!' }, null, 3]))
  assert.deepEqual(loadTakes(), [{ number: 1, notes }])
  for (const text of ['{}', '"x"', 'oops']) {
    items.set(KEY, text)
    assert.deepEqual(loadTakes(), [])
  }
})
