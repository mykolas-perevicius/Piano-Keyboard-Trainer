import { useAppStore } from '@/store/appStore'
import { useSongStore } from '@/store/songStore'

/** Show the next key to play, or the result */
function showProgress(isDone: boolean): void {
  const { targetNote, setTargetNote, setMode } = useAppStore.getState()
  const { notes, run } = useSongStore.getState()
  const next = notes[run.index]?.midi ?? null
  if (next !== targetNote) setTargetNote(next)
  if (isDone) setMode('song-complete')
}

/** Let time pass in the running song */
export function tickSong(seconds: number): void {
  if (useAppStore.getState().mode !== 'song-active') return
  showProgress(useSongStore.getState().tick(seconds))
}

/** Play a note of the running song */
export function playSongNote(midi: number): void {
  const { result, isDone } = useSongStore.getState().play(midi)
  if (result === 'wrong') useAppStore.getState().flashWrongNote(midi)
  showProgress(isDone)
}
