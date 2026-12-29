import { useAppStore } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'
import { calculateAccuracy } from '@/lessons/LessonEngine'
import { restartLesson, startLesson, stopLesson } from '@/lessons/lessonActions'

/**
 * Hook for managing lesson state and actions
 */
export function useLesson() {
  const mode = useAppStore((s) => s.mode)

  const scaleId = useLessonStore((s) => s.scaleId)
  const rootMidi = useLessonStore((s) => s.rootMidi)
  const sequence = useLessonStore((s) => s.sequence)
  const currentIndex = useLessonStore((s) => s.currentIndex)
  const stats = useLessonStore((s) => s.stats)

  // Get current target note
  const targetNote = sequence[currentIndex] ?? null

  // Calculate progress
  const progress = sequence.length > 0 ? (currentIndex / sequence.length) * 100 : 0

  // Calculate accuracy
  const accuracy = calculateAccuracy(stats.correct, stats.wrong)

  return {
    // State
    mode,
    scaleId,
    rootMidi,
    sequence,
    currentIndex,
    targetNote,
    stats,
    progress,
    accuracy,
    isActive: mode === 'lesson-active',
    isComplete: mode === 'lesson-complete',

    // Actions
    startLesson,
    stopLesson,
    restartLesson,
  }
}
