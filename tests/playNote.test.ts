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
  ...(await import('../src/input/playNote')),
  ...(await import('../src/store/appStore')),
  ...(await import('../src/store/lessonStore')),
}

function setup() {
  assert.ok(modules)
  const { useAppStore, useLessonStore, ...play } = modules
  return { ...play, app: useAppStore, lesson: useLessonStore }
}

beforeEach(() => {
  if (!modules) return
  const { app, lesson } = setup()
  app.getState().clearActiveNotes()
  app.getState().updateSettings({ advanceOnWrong: false })
  lesson.getState().startLesson('major', 60, 'ascending', [60, 62])
  app.getState().setTargetNote(60)
  app.getState().setMode('lesson-active')
})

test('a correct note moves the target and stays held', { skip }, () => {
  const { app, lesson, playNoteOn } = setup()
  playNoteOn(60)
  assert.equal(app.getState().targetNote, 62)
  assert.equal(lesson.getState().currentIndex, 1)
  assert.deepEqual([...app.getState().activeNotes], [60])
})

test('the last note completes the lesson', { skip }, () => {
  const { app, lesson, playNoteOn } = setup()
  playNoteOn(60)
  playNoteOn(62)
  assert.equal(app.getState().mode, 'lesson-complete')
  assert.equal(app.getState().targetNote, null)
  assert.equal(lesson.getState().stats.correct, 2)
  playNoteOn(64)
  assert.equal(lesson.getState().stats.wrong, 0)
})

test('a wrong note flashes and keeps the target', { skip }, () => {
  const { app, lesson, playNoteOn } = setup()
  playNoteOn(61)
  assert.equal(app.getState().wrongNote, 61)
  assert.equal(app.getState().targetNote, 60)
  assert.equal(lesson.getState().stats.wrong, 1)
})

test('with advanceOnWrong the target and the position move together', { skip }, () => {
  const { app, lesson, playNoteOn } = setup()
  app.getState().updateSettings({ advanceOnWrong: true })
  playNoteOn(61)
  assert.equal(app.getState().targetNote, 62)
  assert.equal(lesson.getState().currentIndex, 1)
  playNoteOn(62)
  assert.equal(app.getState().mode, 'lesson-complete')
})

test('free play is not scored', { skip }, () => {
  const { app, lesson, playNoteOn, playNoteOff } = setup()
  app.getState().setMode('free-play')
  playNoteOn(61)
  playNoteOff(61)
  assert.equal(lesson.getState().stats.wrong, 0)
  assert.equal(app.getState().activeNotes.size, 0)
})
