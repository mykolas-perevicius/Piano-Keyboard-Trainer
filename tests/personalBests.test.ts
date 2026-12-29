import assert from 'node:assert/strict'
import { beforeEach, test, type TestContext } from 'node:test'
import { loadPersonalBests, personalBestKey, recordPersonalBest } from '../src/lib/personalBests'

const KEY = 'piano-trainer-personal-bests-v1'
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

const stats = (correct: number, wrong: number, bestStreak: number) => ({
  correct,
  wrong,
  streak: 0,
  bestStreak,
})
const major = personalBestKey('major', 60)

test('the first completed lesson is the best one, and is saved', () => {
  assert.deepEqual(loadPersonalBests(), {})
  const bests = recordPersonalBest({}, major, stats(8, 2, 5))
  assert.deepEqual(bests, { 'major-60': { bestStreak: 5, accuracy: 80 } })
  assert.deepEqual(loadPersonalBests(), bests)
})

test('a worse run changes nothing', () => {
  const best = recordPersonalBest({}, major, stats(8, 0, 8))
  assert.deepEqual(recordPersonalBest(best, major, stats(8, 8, 3)), best)
  assert.deepEqual(loadPersonalBests(), best)
})

test('streak and accuracy improve separately', () => {
  let bests = recordPersonalBest({}, major, stats(8, 0, 8))
  bests = recordPersonalBest(bests, major, stats(15, 5, 12))
  assert.deepEqual(bests[major], { bestStreak: 12, accuracy: 100 })
})

test('each scale and root has its own', () => {
  let bests = recordPersonalBest({}, major, stats(8, 0, 8))
  bests = recordPersonalBest(bests, personalBestKey('major', 62), stats(8, 8, 2))
  recordPersonalBest(bests, personalBestKey('blues', 60), stats(7, 7, 3))
  assert.deepEqual(loadPersonalBests(), {
    'major-60': { bestStreak: 8, accuracy: 100 },
    'major-62': { bestStreak: 2, accuracy: 50 },
    'blues-60': { bestStreak: 3, accuracy: 50 },
  })
})

test('a better run from another tab is kept', () => {
  recordPersonalBest({}, major, stats(8, 0, 8))
  assert.deepEqual(recordPersonalBest({}, major, stats(8, 8, 2))[major], { bestStreak: 8, accuracy: 100 })
})

test('unusable stored entries are dropped, the rest is kept', (t: TestContext) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const good = { bestStreak: 4, accuracy: 90 }
  items.set(
    KEY,
    JSON.stringify({ good, a: null, b: 5, c: { bestStreak: 4 }, d: { bestStreak: -1, accuracy: 50 }, e: { bestStreak: 1, accuracy: 101 } })
  )
  assert.deepEqual(loadPersonalBests(), { good })
  items.set(KEY, 'null')
  assert.deepEqual(loadPersonalBests(), {})
  assert.equal(warn.mock.callCount(), 0)
  items.set(KEY, '{oops')
  assert.deepEqual(loadPersonalBests(), {})
  assert.equal(warn.mock.callCount(), 1)
})

test('with storage blocked the best still holds for the session', (t: TestContext) => {
  t.mock.method(console, 'warn', () => {})
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked')
    },
  })
  const bests = recordPersonalBest({}, major, stats(8, 0, 8))
  assert.deepEqual(recordPersonalBest(bests, major, stats(8, 8, 2)), bests)
})

test('a better run from while storage was blocked is not lost to an older one', () => {
  recordPersonalBest({}, major, stats(8, 8, 9))
  const known = { [major]: { bestStreak: 8, accuracy: 100 } }
  const bests = recordPersonalBest(known, personalBestKey('blues', 60), stats(7, 7, 3))
  assert.deepEqual(bests[major], { bestStreak: 9, accuracy: 100 })
  assert.deepEqual(loadPersonalBests(), bests)
})
