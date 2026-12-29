import { startNote, stopNote } from '@/input/playNote'
import { useTakeStore, type Replay } from '@/store/takeStore'
import { replay } from './replay'
import { takeRecorder } from './TakeRecorder'

let stopCurrent: (() => void) | null = null

/**
 * Play notes back on the piano: keys light up and sound, but nothing is scored
 */
export function startReplay({ id, notes }: Replay): void {
  stopReplay()
  const { setReplay, setReplayNote } = useTakeStore.getState()
  setReplay({ id, notes })
  stopCurrent = replay(notes, {
    onNoteOn: (midi) => {
      setReplayNote(midi)
      startNote('replay', midi)
    },
    onNoteOff: (midi) => stopNote('replay', midi),
    onEnd: stopReplay,
  })
}

export function stopReplay(): void {
  if (!stopCurrent) return
  stopCurrent()
  stopCurrent = null
  useTakeStore.getState().setReplay(null)
}

/** Stop the replay with the given id, if that is the one playing */
export function stopReplayOf(id: string): void {
  if (useTakeStore.getState().replay?.id === id) stopReplay()
}

/**
 * Record what the player plays, in free play as well as in a lesson or song
 */
export function startRecording(): void {
  stopReplay()
  takeRecorder.start()
  useTakeStore.getState().setRecording(true)
}

/** Stop recording and keep the take. False when nothing was played. */
export function stopRecording(): boolean {
  const { add, setRecording } = useTakeStore.getState()
  const notes = takeRecorder.finish()
  setRecording(false)
  if (notes.length === 0) return false
  add(notes)
  return true
}
