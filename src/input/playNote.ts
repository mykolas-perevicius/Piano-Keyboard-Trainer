import { audioEngine } from '@/audio/AudioEngine'
import { useAppStore } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'
import { useSongStore } from '@/store/songStore'
import { getSong } from '@/songs/songs'
import { takeRecorder } from '@/recording/TakeRecorder'

// The player and a replay can hold the same key. It sounds until both let go.
const held = { player: new Set<number>(), replay: new Set<number>() }

/** Show and sound a note, without scoring or recording it */
export function startNote(by: keyof typeof held, midi: number, velocity?: number): void {
  held[by].add(midi)
  useAppStore.getState().noteOn(midi)
  audioEngine.noteOn(midi, velocity)
}

export function stopNote(by: keyof typeof held, midi: number): void {
  held[by].delete(midi)
  if (held.player.has(midi) || held.replay.has(midi)) return
  useAppStore.getState().noteOff(midi)
  audioEngine.noteOff(midi)
}

/**
 * Start a note, from a keyboard or the on-screen piano: show it, sound it,
 * record it, and score it when a lesson or song is running.
 *
 * Reads the stores when called instead of through hooks. A handler that changed
 * with every lesson step would restart the InputManager, which releases all held
 * notes and so cut each correct note short.
 */
export function playNoteOn(midi: number, velocity?: number): void {
  const { mode, settings, setMode, setTargetNote, flashWrongNote } = useAppStore.getState()

  startNote('player', midi, velocity)
  takeRecorder.noteOn(midi)

  if (mode === 'song-active') {
    const { songId, play } = useSongStore.getState()
    const { result, done, run } = play(midi)
    if (result === 'wrong') flashWrongNote(midi)
    if (done) setMode('song-complete')
    setTargetNote(songId ? (getSong(songId).notes[run.index]?.midi ?? null) : null)
    return
  }

  if (mode !== 'lesson-active') return

  const result = useLessonStore.getState().submitNote(midi, settings.advanceOnWrong)
  if (!result.correct) flashWrongNote(midi)
  if (result.done) setMode('lesson-complete')
  setTargetNote(result.next)
}

export function playNoteOff(midi: number): void {
  stopNote('player', midi)
  takeRecorder.noteOff(midi)
}
