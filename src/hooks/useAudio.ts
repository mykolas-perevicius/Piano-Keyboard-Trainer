import { useCallback } from 'react'
import { audioEngine } from '@/audio/AudioEngine'
import { useAppStore } from '@/store/appStore'

/**
 * Hook for interacting with the audio engine
 */
export function useAudio() {
  const settings = useAppStore((s) => s.settings)
  const setAudioEnabled = useAppStore((s) => s.setAudioEnabled)
  const setMode = useAppStore((s) => s.setMode)

  const initialize = useCallback(async () => {
    await audioEngine.initialize()
    audioEngine.setVolume(settings.volume)
    audioEngine.setWaveform(settings.waveform)
    setAudioEnabled(true)
    setMode('free-play')
  }, [settings.volume, settings.waveform, setAudioEnabled, setMode])

  const noteOn = useCallback((midi: number) => {
    audioEngine.noteOn(midi)
  }, [])

  const noteOff = useCallback((midi: number) => {
    audioEngine.noteOff(midi)
  }, [])

  const panic = useCallback(() => {
    audioEngine.panic()
  }, [])

  const setVolume = useCallback((volume: number) => {
    audioEngine.setVolume(volume)
  }, [])

  const setWaveform = useCallback((waveform: 'sine' | 'triangle') => {
    audioEngine.setWaveform(waveform)
  }, [])

  return {
    initialize,
    noteOn,
    noteOff,
    panic,
    setVolume,
    setWaveform,
    isReady: audioEngine.isReady(),
  }
}
