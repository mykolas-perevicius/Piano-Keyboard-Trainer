import assert from 'node:assert/strict'
import { beforeEach, test, type TestContext } from 'node:test'
import { loadSongBests, recordSongBest } from '../src/lib/songBests'

const KEY = 'piano-trainer-song-bests-v1'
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

test('the highest score of each song is kept', () => {
  let bests = recordSongBest({}, 'twinkle', 80)
  bests = recordSongBest(bests, 'twinkle', 60)
  bests = recordSongBest(bests, 'ode-to-joy', 40)
  assert.deepEqual(bests, { twinkle: 80, 'ode-to-joy': 40 })
  assert.deepEqual(loadSongBests(), bests)
})

test('unusable stored scores are left out', (t: TestContext) => {
  t.mock.method(console, 'warn', () => {})
  items.set(KEY, '{"twinkle":70,"ode-to-joy":"90","fur-elise":900,"frere-jacques":null}')
  assert.deepEqual(loadSongBests(), { twinkle: 70 })
  items.set(KEY, 'oops')
  assert.deepEqual(loadSongBests(), {})
})

test('a better score from while storage was blocked is not lost to an older one', () => {
  items.set(KEY, '{"twinkle":50,"ode-to-joy":90}')
  const bests = recordSongBest({ twinkle: 80, 'ode-to-joy': 40 }, 'fur-elise', 70)
  assert.deepEqual(bests, { twinkle: 80, 'ode-to-joy': 90, 'fur-elise': 70 })
  assert.deepEqual(loadSongBests(), bests)
})
