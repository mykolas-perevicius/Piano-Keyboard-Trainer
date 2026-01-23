import { useEffect, useCallback } from 'react'
import { inputManager } from '@/input/InputManager'
import { audioEngine } from '@/audio/AudioEngine'
import { useAppStore } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'

/**
 * Hook that sets up keyboard input handling
 * Connects keyboard events to audio engine and lesson system
 */
export function useKeyboardInput() {
  const mode = useAppStore((s) => s.mode)
  const audioEnabled = useAppStore((s) => s.audioEnabled)
  const settings = useAppStore((s) => s.settings)
  const noteOn = useAppStore((s) => s.noteOn)
  const noteOff = useAppStore((s) => s.noteOff)
  const setTargetNote = useAppStore((s) => s.setTargetNote)
  const flashWrongNote = useAppStore((s) => s.flashWrongNote)
  const setMode = useAppStore((s) => s.setMode)

  const lessonSequence = useLessonStore((s) => s.sequence)
  const lessonIndex = useLessonStore((s) => s.currentIndex)
  const submitNote = useLessonStore((s) => s.submitNote)

  // Handle note on
  const handleNoteOn = useCallback(
    (midi: number) => {
      // Update visual state
      noteOn(midi)

      // Play audio
      audioEngine.noteOn(midi)

      // Handle lesson mode
      if (mode === 'lesson-active') {
        const result = submitNote(midi)

        if (result.correct) {
          // Move to next note or complete
          if (result.done) {
            setMode('lesson-complete')
            setTargetNote(null)
          } else {
            // Update target to next note
            const nextNote = lessonSequence[lessonIndex + 1]
            setTargetNote(nextNote ?? null)
          }
        } else {
          // Flash wrong note
          flashWrongNote(midi)

          // If advanceOnWrong is enabled, still move forward
          if (settings.advanceOnWrong) {
            if (result.done) {
              setMode('lesson-complete')
              setTargetNote(null)
            } else {
              const nextNote = lessonSequence[lessonIndex + 1]
              setTargetNote(nextNote ?? null)
            }
          }
        }
      }
    },
    [
      mode,
      noteOn,
      submitNote,
      lessonSequence,
      lessonIndex,
      setTargetNote,
      flashWrongNote,
      settings.advanceOnWrong,
      setMode,
    ]
  )

  // Handle note off
  const handleNoteOff = useCallback(
    (midi: number) => {
      noteOff(midi)
      audioEngine.noteOff(midi)
    },
    [noteOff]
  )

  // Start/stop input manager based on audio state
  useEffect(() => {
    if (audioEnabled) {
      inputManager.start({
        onNoteOn: handleNoteOn,
        onNoteOff: handleNoteOff,
      })
    }

    return () => {
      inputManager.stop()
    }
  }, [audioEnabled, handleNoteOn, handleNoteOff])

  // Panic function to stop all notes
  const panic = useCallback(() => {
    inputManager.releaseAllNotes()
    audioEngine.panic()
    useAppStore.getState().clearActiveNotes()
  }, [])

  return { panic }
}
