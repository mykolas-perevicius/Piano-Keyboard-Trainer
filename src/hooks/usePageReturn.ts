import { useEffect } from 'react'
import { audioEngine } from '@/audio/AudioEngine'
import { stopReplay } from '@/recording/takeActions'

/** What a tap or a key press gives, which lets a browser start the sound */
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'] as const

/**
 * Keeps the page in order when it goes to the background and comes back
 */
export function usePageReturn() {
  useEffect(() => {
    const handleVisibility = () => {
      // Timers all but stop in the background, and a replay with them
      if (document.hidden) stopReplay()
      else void audioEngine.recover()
    }
    const wake = () => audioEngine.wake()

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pageshow', handleVisibility)
    for (const type of GESTURES) window.addEventListener(type, wake, true)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pageshow', handleVisibility)
      for (const type of GESTURES) window.removeEventListener(type, wake, true)
    }
  }, [])
}
