import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

// The stores need zustand, so these run only after `npm install`
let installed = true
try {
  import.meta.resolve('zustand')
} catch {
  installed = false
}
const skip = installed ? false : 'zustand is not installed'

const storage = { getItem: () => null, setItem: () => {} }
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })

const modules = installed && {
  ...(await import('../src/lessons/lessonActions')),
  ...(await import('../src/store/appStore')),
  ...(await import('../src/store/lessonStore')),
}

function setup() {
  assert.ok(modules)
  const { startLesson, restartLesson, stopLesson, useAppStore, useLessonStore } = modules
  return { startLesson, restartLesson, stopLesson, app: useAppStore, lesson: useLessonStore }
}

beforeEach(() => {
  if (modules) setup().stopLesson()
})

const UP = [60, 62, 64, 65, 67, 69, 71, 72]
const DOWN = [...UP].reverse()

test('each mode plays its own sequence, starting on its first note', { skip }, () => {
  const { startLesson, app, lesson } = setup()
  const expected = { ascending: UP, descending: DOWN, both: [...UP, ...DOWN.slice(1)] }
  for (const mode of ['ascending', 'descending', 'both'] as const) {
    startLesson({ scaleId: 'major', rootMidi: 60, mode })
    assert.deepEqual(lesson.getState().sequence, expected[mode])
    assert.equal(app.getState().targetNote, expected[mode][0])
    assert.equal(app.getState().mode, 'lesson-active')
  }
  startLesson({ scaleId: 'major', rootMidi: 60, mode: 'random' })
  assert.deepEqual([...lesson.getState().sequence].sort(), UP)
  assert.equal(app.getState().targetNote, lesson.getState().sequence[0])
})

test('restart keeps the scale, root and mode', { skip }, () => {
  const { startLesson, restartLesson, app, lesson } = setup()
  startLesson({ scaleId: 'major', rootMidi: 60, mode: 'descending' })
  lesson.getState().submitNote(72)
  lesson.getState().submitNote(60)
  restartLesson()
  const { mode, sequence, currentIndex, stats } = lesson.getState()
  assert.deepEqual([mode, sequence, currentIndex], ['descending', DOWN, 0])
  assert.deepEqual(stats, { correct: 0, wrong: 0, streak: 0, bestStreak: 0 })
  assert.equal(app.getState().targetNote, 72)
})

test('stop goes back to free play, and then there is nothing to restart', { skip }, () => {
  const { startLesson, restartLesson, stopLesson, app, lesson } = setup()
  startLesson({ scaleId: 'blues', rootMidi: 48, mode: 'both' })
  stopLesson()
  restartLesson()
  assert.equal(app.getState().mode, 'free-play')
  assert.equal(app.getState().targetNote, null)
  assert.deepEqual(lesson.getState().sequence, [])
})

test('only a completed lesson counts for the personal best', { skip }, () => {
  const { startLesson, restartLesson, lesson } = setup()
  startLesson({ scaleId: 'pentatonic_major', rootMidi: 50, mode: 'ascending' })
  const { sequence } = lesson.getState()
  const best = () => lesson.getState().personalBests['pentatonic_major-50']

  lesson.getState().submitNote(sequence[0])
  restartLesson()
  assert.equal(best(), undefined)

  for (const midi of sequence) lesson.getState().submitNote(midi)
  assert.deepEqual(best(), { bestStreak: sequence.length, accuracy: 100 })

  restartLesson()
  for (const midi of sequence) {
    lesson.getState().submitNote(midi + 1)
    lesson.getState().submitNote(midi)
  }
  assert.deepEqual(best(), { bestStreak: sequence.length, accuracy: 100 })
})
