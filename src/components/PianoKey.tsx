import { memo } from 'react'
import { cn } from '@/lib/utils'
import { midiToNoteName, isBlackKey } from '@/audio/midi'

interface PianoKeyProps {
  midi: number
  left: number
  width: number
  isActive: boolean
  isTarget: boolean
  isWrong: boolean
  showNoteLabel: boolean
  keyLabel: string | null
}

export const PianoKey = memo(function PianoKey({
  midi,
  left,
  width,
  isActive,
  isTarget,
  isWrong,
  showNoteLabel,
  keyLabel,
}: PianoKeyProps) {
  const isBlack = isBlackKey(midi)
  const noteName = midiToNoteName(midi)

  // Base styles for white and black keys
  const baseStyles = isBlack
    ? 'z-10 h-3/5 rounded-b-md'
    : 'h-full rounded-b-lg border-x border-b border-gray-300'

  // Color styles based on state
  const colorStyles = cn(
    // Default colors
    isBlack ? 'bg-gray-900' : 'bg-white',
    // Active (pressed) state
    isActive && 'bg-blue-500',
    // Target (lesson cue) state - pulsing green
    isTarget && !isActive && 'bg-green-400 animate-pulse',
    // Wrong note flash - red
    isWrong && 'bg-red-500'
  )

  // Text color based on key color and state
  const textColor = cn(
    isBlack || isActive || isWrong ? 'text-white' : 'text-gray-700',
    isTarget && !isActive && 'text-gray-900'
  )

  return (
    <button
      className={cn(
        'absolute top-0',
        baseStyles,
        colorStyles,
        'flex flex-col items-center justify-end pb-2 transition-colors duration-75',
        'focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-inset',
        'select-none cursor-pointer',
        isBlack && 'shadow-lg'
      )}
      type="button"
      style={{ left, width }}
      data-midi={midi}
      data-target={isTarget}
      aria-pressed={isActive}
      tabIndex={-1}
      aria-label={noteName}
    >
      {keyLabel && (
        <span
          className={cn(
            'text-xs font-mono mb-1 phone:hidden',
            textColor,
            isBlack ? 'text-[10px]' : ''
          )}
        >
          {keyLabel}
        </span>
      )}
      {showNoteLabel && (
        <span
          className={cn(
            'text-xs font-medium',
            textColor,
            isBlack ? 'text-[10px]' : ''
          )}
        >
          {noteName}
        </span>
      )}
    </button>
  )
})
