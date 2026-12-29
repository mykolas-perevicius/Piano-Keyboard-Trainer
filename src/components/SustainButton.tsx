import type { PointerEvent } from 'react'
import { inputManager } from '@/input/InputManager'
import { useAppStore } from '@/store/appStore'
import { cn } from '@/lib/utils'

const pointerSource = (event: PointerEvent) => `sustain-button-${event.pointerId}`

/**
 * Sustain pedal for the thumb or the mouse: on while it is held, like Space. It
 * looks pressed whenever the pedal is down, whatever holds it.
 */
export function SustainButton() {
  const isDown = useAppStore((s) => s.isSustaining)

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    inputManager.setSustain(pointerSource(event), true)
  }

  const handlePointerEnd = (event: PointerEvent<HTMLButtonElement>) => {
    inputManager.setSustain(pointerSource(event), false)
  }

  return (
    <button
      type="button"
      tabIndex={-1} // Space does the same for the keyboard
      aria-pressed={isDown}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd} // In case neither of these came
      onContextMenu={(event) => event.preventDefault()}
      className={cn(
        'h-9 px-4 rounded-md border text-sm font-medium touch-none cursor-pointer transition-colors',
        isDown ? 'bg-blue-500 border-blue-400 text-white' : 'border-gray-600 text-gray-300 hover:bg-gray-700'
      )}
    >
      Hold to sustain
    </button>
  )
}
