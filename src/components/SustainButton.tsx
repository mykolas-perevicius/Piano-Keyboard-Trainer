import { useState, type PointerEvent } from 'react'
import { inputManager } from '@/input/InputManager'
import { cn } from '@/lib/utils'

/**
 * Sustain pedal for the thumb or the mouse: on while it is held, like Space
 */
export function SustainButton() {
  const [isDown, setIsDown] = useState(false)

  const setPedal = (down: boolean) => {
    setIsDown(down)
    inputManager.setSustain(down)
  }

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setPedal(true)
  }

  return (
    <button
      type="button"
      tabIndex={-1} // Space does the same for the keyboard
      aria-pressed={isDown}
      onPointerDown={handlePointerDown}
      onPointerUp={() => setPedal(false)}
      onPointerCancel={() => setPedal(false)}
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
