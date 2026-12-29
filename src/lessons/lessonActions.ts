import { useAppStore } from '@/store/appStore'
import { stopReplay } from '@/recording/takeActions'
import { useLessonStore } from '@/store/lessonStore'
import { useSongStore } from '@/store/songStore'
import { generateSequence, type LessonConfig } from './LessonEngine'

/**
 * Start a new lesson and show its first note
 */
export function startLesson(config: Omit<LessonConfig, 'repeatCount'>): void {
  const { setTargetNote, setMode } = useAppStore.getState()
  const { scaleId, rootMidi, mode } = config
  const sequence = generateSequence({ ...config, repeatCount: 1 })

  stopReplay()
  useSongStore.getState().end()
  useLessonStore.getState().startLesson(scaleId, rootMidi, mode, sequence)
  setTargetNote(sequence[0] ?? null)
  setMode('lesson-active')
}

/**
 * Start the current lesson over: same scale, root and mode. A random lesson is
 * shuffled again.
 */
export function restartLesson(): void {
  const { scaleId, rootMidi, mode } = useLessonStore.getState()
  if (scaleId) startLesson({ scaleId, rootMidi, mode })
}

/**
 * Leave the lesson and go back to free play
 */
export function stopLesson(): void {
  const { setTargetNote, setMode } = useAppStore.getState()
  useLessonStore.getState().endLesson()
  setTargetNote(null)
  setMode('free-play')
}
