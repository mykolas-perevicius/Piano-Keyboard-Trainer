import { useCallback } from 'react'
import { audioEngine } from '@/audio/AudioEngine'
import { useAppStore } from '@/store/appStore'

/**
 * Hook for turning on the sound, from a click
 */
export function useAudio() {
  const settings = useAppStore((s) => s.settings)
  const setAudioEnabled = useAppStore((s) => s.setAudioEnabled)
  const setMode = useAppStore((s) => s.setMode)

  const initialize = useCallback(() => {
    audioEngine.initialize()
    audioEngine.setVolume(settings.volume)
    audioEngine.setWaveform(settings.waveform)
    setAudioEnabled(true)
    setMode('free-play')
  }, [settings.volume, settings.waveform, setAudioEnabled, setMode])

  return { initialize }
}
