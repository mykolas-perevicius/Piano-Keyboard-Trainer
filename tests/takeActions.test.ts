import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'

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
  ...(await import('../src/recording/takeActions')),
  ...(await import('../src/lessons/lessonActions')),
  ...(await import('../src/input/playNote')),
  ...(await import('../src/store/appStore')),
  ...(await import('../src/store/lessonStore')),
  ...(await import('../src/store/takeStore')),
}

function setup() {
  assert.ok(modules)
  const { useAppStore, useLessonStore, useTakeStore, ...actions } = modules
  return {
    ...actions,
    lit: () => [...useAppStore.getState().activeNotes].sort(),
    lesson: () => useLessonStore.getState(),
    take: () => useTakeStore.getState(),
  }
}

let time = 0
beforeEach(() => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout'] })
  mock.method(performance, 'now', () => time)
  if (!modules) return
  setup().stopReplay()
  setup().stopLesson()
  for (const { number } of setup().take().takes) setup().take().remove(number)
})

const wait = (ms: number) => {
  time += ms
  mock.timers.tick(ms)
}

test('what is played while recording becomes a take', { skip }, () => {
  const { startRecording, stopRecording, playNoteOn, playNoteOff, take } = setup()
  playNoteOn(59)
  playNoteOff(59)
  startRecording()
  assert.equal(take().isRecording, true)
  wait(1000)
  playNoteOn(60)
  wait(200)
  playNoteOff(60)
  assert.equal(stopRecording(), true)
  assert.equal(take().isRecording, false)
  assert.deepEqual(take().takes.map(({ notes }) => notes), [[{ midi: 60, start: 0, duration: 200 }]])
})

test('an empty recording is not kept', { skip }, () => {
  const { startRecording, stopRecording, take } = setup()
  startRecording()
  assert.equal(stopRecording(), false)
  assert.deepEqual(take().takes, [])
})

const notes = [
  { midi: 60, start: 0, duration: 300 },
  { midi: 64, start: 100, duration: 300 },
]

test('a replay lights the keys and ends by itself', { skip }, () => {
  const { startReplay, lit, take } = setup()
  startReplay({ id: 'x', notes })
  wait(1)
  assert.deepEqual(lit(), [60])
  wait(100)
  assert.deepEqual(lit(), [60, 64])
  assert.equal(take().replayNote, 64)
  wait(200)
  assert.deepEqual(lit(), [64])
  wait(200)
  assert.deepEqual(lit(), [])
  assert.equal(take().replay, null)
})

test('a replay does not cut off the note that the player holds, nor the other way round', { skip }, () => {
  const { startReplay, playNoteOn, playNoteOff, lit } = setup()
  startReplay({ id: 'x', notes })
  wait(1)
  playNoteOn(60)
  wait(350)
  assert.deepEqual(lit(), [60, 64])
  playNoteOff(60)
  playNoteOn(64)
  playNoteOff(64)
  assert.deepEqual(lit(), [64])
  wait(100)
  assert.deepEqual(lit(), [])
})

test('starting a lesson stops a replay, which is never scored', { skip }, () => {
  const { startReplay, startLesson, lit, lesson, take } = setup()
  startReplay({ id: 'x', notes })
  wait(150)
  startLesson({ scaleId: 'major', rootMidi: 60, mode: 'ascending' })
  assert.deepEqual(lit(), [])
  assert.equal(take().replay, null)
  wait(1000)
  assert.equal(lesson().currentIndex, 0)
  assert.equal(lesson().stats.wrong, 0)
})
