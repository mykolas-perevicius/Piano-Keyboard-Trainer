import { useAppStore } from '@/store/appStore'
import { stopReplay } from '@/recording/takeActions'
import { useLessonStore } from '@/store/lessonStore'
import { useSongStore } from '@/store/songStore'
import type { SongId } from './songs'

/**
 * Start playing along with a song, or with the chosen part of it, from its beginning
 */
export function startSong(id: SongId): void {
  const { setTargetNote, setMode } = useAppStore.getState()
  stopReplay()
  useLessonStore.getState().endLesson()
  useSongStore.getState().start(id)
  setTargetNote(useSongStore.getState().notes[0].midi)
  setMode('song-active')
}

/**
 * Leave the song and go back to free play
 */
export function stopSong(): void {
  const { setTargetNote, setMode } = useAppStore.getState()
  useSongStore.getState().end()
  setTargetNote(null)
  setMode('free-play')
}
