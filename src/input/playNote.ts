import { audioEngine } from '@/audio/AudioEngine'
import { useAppStore } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'
import { useSongStore } from '@/store/songStore'
import { getSong } from '@/songs/songs'

/**
 * Start a note, from the keyboard or the on-screen piano: show it, sound it and
 * score it when a lesson or song is running.
 *
 * Reads the stores when called instead of through hooks. A handler that changed
 * with every lesson step would restart the InputManager, which releases all held
 * notes and so cut each correct note short.
 */
export function playNoteOn(midi: number): void {
  const { mode, settings, noteOn, setMode, setTargetNote, flashWrongNote } =
    useAppStore.getState()

  noteOn(midi)
  audioEngine.noteOn(midi)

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
  useAppStore.getState().noteOff(midi)
  audioEngine.noteOff(midi)
}
