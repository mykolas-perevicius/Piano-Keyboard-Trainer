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
  ...(await import('../src/songs/songProgress')),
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
  setup().song().setPart(null)
  setup().song().setWaits(true)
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

test('a part is played over and over, and does not count as a best score', { skip }, () => {
  const { startSong, playNoteOn, tickSong, app, song } = setup()
  song().setPart({ from: 1, to: 1 })
  startSong('frere-jacques')
  const before = song().bests['frere-jacques']
  const attempt = song().attempt
  assert.deepEqual(song().notes.map(({ midi }) => midi), [60, 62, 64, 60])
  for (const midi of [60, 62, 65, 64, 60]) playNoteOn(midi) // One wrong key
  assert.equal(app().mode, 'song-active')
  assert.equal(app().targetNote, 60)
  assert.equal(song().run.index, 0)
  assert.equal(song().lastRound?.number, 1)
  assert.deepEqual(song().lastRound?.missed.map(({ midi }) => midi), [64])

  song().setWaits(false)
  tickSong(60)
  assert.equal(app().mode, 'song-active')
  assert.equal(song().lastRound?.number, 2)
  assert.equal(song().lastRound?.missed.length, 4)
  assert.equal(song().lastRound?.score, 0)
  assert.equal(song().bests['frere-jacques'], before)
  assert.equal(song().attempt, attempt)
})

test('a song that does not wait moves the target and ends by itself', { skip }, () => {
  const { startSong, tickSong, app, song } = setup()
  song().setWaits(false)
  startSong('ode-to-joy')
  const { notes } = song()
  while (song().run.index < 2) tickSong(0.05)
  assert.equal(song().lastResult, 'missed')
  assert.equal(app().targetNote, notes[2].midi)
  tickSong(600)
  assert.equal(app().mode, 'song-complete')
  assert.equal(app().targetNote, null)
  assert.equal(song().run.missed.length, notes.length)
  tickSong(1)
  assert.equal(app().mode, 'song-complete')
})
