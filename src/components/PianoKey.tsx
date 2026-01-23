import { memo } from 'react'
import { cn } from '@/lib/utils'
import { midiToNoteName, isBlackKey } from '@/audio/midi'
import { keyMapper } from '@/input/KeyMapper'

interface PianoKeyProps {
  midi: number
  isActive: boolean
  isTarget: boolean
  isWrong: boolean
  showNoteLabel: boolean
  showKeyLabel: boolean
  onClick?: () => void
}

export const PianoKey = memo(function PianoKey({
  midi,
  isActive,
  isTarget,
  isWrong,
  showNoteLabel,
  showKeyLabel,
  onClick,
}: PianoKeyProps) {
  const isBlack = isBlackKey(midi)
  const noteName = midiToNoteName(midi)
  const keyLabel = keyMapper.getLabelForMidi(midi)

  // Base styles for white and black keys
  const baseStyles = isBlack
    ? 'absolute z-10 h-24 w-8 -ml-4 rounded-b-md'
    : 'relative h-40 w-12 rounded-b-lg border-x border-b border-gray-300'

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
        baseStyles,
        colorStyles,
        'flex flex-col items-center justify-end pb-2 transition-colors duration-75',
        'focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-inset',
        'select-none cursor-pointer',
        isBlack && 'shadow-lg'
      )}
      onMouseDown={onClick}
      tabIndex={-1}
      aria-label={noteName}
    >
      {showKeyLabel && keyLabel && (
        <span
          className={cn(
            'text-xs font-mono mb-1',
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
