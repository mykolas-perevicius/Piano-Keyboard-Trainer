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
  ...(await import('../src/songs/songActions')),
  ...(await import('../src/songs/songs')),
  ...(await import('../src/lessons/lessonActions')),
  ...(await import('../src/input/playNote')),
  ...(await import('../src/store/appStore')),
  ...(await import('../src/store/lessonStore')),
  ...(await import('../src/store/songStore')),
}

function setup() {
  assert.ok(modules)
  const { useAppStore, useLessonStore, useSongStore, ...actions } = modules
  return {
    ...actions,
    app: () => useAppStore.getState(),
    lesson: () => useLessonStore.getState(),
    song: () => useSongStore.getState(),
  }
}

beforeEach(() => {
  if (!modules) return
  setup().stopSong()
  setup().stopLesson()
})

test('a song shows its first note, moves on with the right key and flashes a wrong one', { skip }, () => {
  const { startSong, playNoteOn, app, song } = setup()
  startSong('frere-jacques')
  assert.equal(app().mode, 'song-active')
  assert.equal(app().targetNote, 60)
  playNoteOn(61)
  assert.equal(app().wrongNote, 61)
  assert.equal(app().targetNote, 60)
  playNoteOn(60)
  assert.equal(app().targetNote, 62)
  assert.equal(song().run.index, 1)
  assert.equal(song().run.wrong, 1)
})

test('playing a song to the end completes it and keeps the score', { skip }, () => {
  const { startSong, playNoteOn, getSong, app, song } = setup()
  startSong('twinkle')
  for (const { midi } of getSong('twinkle').notes) {
    assert.equal(app().mode, 'song-active')
    song().tick(10)
    playNoteOn(midi)
  }
  assert.equal(app().mode, 'song-complete')
  assert.equal(app().targetNote, null)
  assert.ok(song().bests.twinkle! >= 40)

  // Free play from here on
  playNoteOn(61)
  assert.equal(song().run.wrong, 0)
})

test('a song and a lesson end each other', { skip }, () => {
  const { startSong, startLesson, app, lesson, song } = setup()
  startLesson({ scaleId: 'major', rootMidi: 62, mode: 'ascending' })
  startSong('twinkle')
  assert.deepEqual(lesson().sequence, [])
  assert.equal(app().targetNote, 60)
  startLesson({ scaleId: 'major', rootMidi: 62, mode: 'ascending' })
  assert.equal(song().songId, null)
  assert.equal(app().mode, 'lesson-active')
  assert.equal(app().targetNote, 62)
})

test('stopping a song goes back to free play', { skip }, () => {
  const { startSong, stopSong, app, song } = setup()
  startSong('ode-to-joy')
  stopSong()
  assert.equal(app().mode, 'free-play')
  assert.equal(app().targetNote, null)
  assert.equal(song().songId, null)
})
