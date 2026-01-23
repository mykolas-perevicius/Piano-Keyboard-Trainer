import { useCallback } from 'react'
import { useAppStore } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'
import { generateSequence, calculateAccuracy, type LessonConfig } from '@/lessons/LessonEngine'
import type { ScaleId } from '@/lessons/scales'

/**
 * Hook for managing lesson state and actions
 */
export function useLesson() {
  const mode = useAppStore((s) => s.mode)
  const setMode = useAppStore((s) => s.setMode)
  const setTargetNote = useAppStore((s) => s.setTargetNote)

  const scaleId = useLessonStore((s) => s.scaleId)
  const rootMidi = useLessonStore((s) => s.rootMidi)
  const sequence = useLessonStore((s) => s.sequence)
  const currentIndex = useLessonStore((s) => s.currentIndex)
  const stats = useLessonStore((s) => s.stats)
  const startLessonStore = useLessonStore((s) => s.startLesson)
  const endLessonStore = useLessonStore((s) => s.endLesson)

  // Start a new lesson
  const startLesson = useCallback(
    (config: { scaleId: ScaleId; rootMidi: number }) => {
      const lessonConfig: LessonConfig = {
        scaleId: config.scaleId,
        rootMidi: config.rootMidi,
        mode: 'ascending', // v1: only ascending
        repeatCount: 1,
      }

      const newSequence = generateSequence(lessonConfig)
      startLessonStore(config.scaleId, config.rootMidi, newSequence)

      // Set first target note
      if (newSequence.length > 0) {
        setTargetNote(newSequence[0])
      }

      setMode('lesson-active')
    },
    [startLessonStore, setTargetNote, setMode]
  )

  // Stop current lesson
  const stopLesson = useCallback(() => {
    endLessonStore()
    setTargetNote(null)
    setMode('free-play')
  }, [endLessonStore, setTargetNote, setMode])

  // Restart current lesson
  const restartLesson = useCallback(() => {
    if (scaleId) {
      startLesson({ scaleId, rootMidi })
    }
  }, [scaleId, rootMidi, startLesson])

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
