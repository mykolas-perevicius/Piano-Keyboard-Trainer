import { useEffect, useCallback } from 'react'
import { inputManager } from '@/input/InputManager'
import { playNoteOff, playNoteOn } from '@/input/playNote'
import { audioEngine } from '@/audio/AudioEngine'
import { useAppStore } from '@/store/appStore'
import { stopReplay } from '@/recording/takeActions'

/**
 * Hook that sets up keyboard input handling
 * Connects keyboard events to audio engine and lesson system
 */
export function useKeyboardInput() {
  const audioEnabled = useAppStore((s) => s.audioEnabled)

  // Start/stop input manager based on audio state
  useEffect(() => {
    if (audioEnabled) {
      inputManager.start({
        onNoteOn: playNoteOn,
        onNoteOff: playNoteOff,
        onSustain: useAppStore.getState().setSustaining,
      })
    }

    return () => {
      inputManager.stop()
    }
  }, [audioEnabled])

  // Panic function to stop all notes
  const panic = useCallback(() => {
    stopReplay()
    inputManager.releaseAllNotes()
    audioEngine.panic()
    useAppStore.getState().clearActiveNotes()
  }, [])

  return { panic }
}
