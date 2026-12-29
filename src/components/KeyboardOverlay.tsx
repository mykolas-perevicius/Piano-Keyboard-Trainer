import { memo } from 'react'
import { cn } from '@/lib/utils'
import { keyMapper } from '@/input/KeyMapper'
import { useAppStore } from '@/store/appStore'
import { midiToNoteNameOnly, isBlackKey } from '@/audio/midi'
import { codeToLabel, TOP_ROW, MIDDLE_ROW, BOTTOM_ROW, TOP_SPILLOVER, MIDDLE_SPILLOVER } from '@/input/keymaps'

interface KeyboardOverlayProps {
  className?: string
}

// Chromatic sequential layout with spillover keys
// Spillover keys play notes from the row below for ergonomic access
const KEYBOARD_ROWS = [
  [...TOP_ROW, ...TOP_SPILLOVER],       // q-p + [ ] \ (spillover plays middle row end)
  [...MIDDLE_ROW, ...MIDDLE_SPILLOVER], // a-; + ' (spillover plays bottom row end)
  [...BOTTOM_ROW],                       // z-/ (base row, no spillover)
]

// Set of spillover keys for visual distinction
const SPILLOVER_KEYS = new Set<string>([...TOP_SPILLOVER, ...MIDDLE_SPILLOVER])

const ROW_LABELS = ['High', 'Mid', 'Low']

export const KeyboardOverlay = memo(function KeyboardOverlay({
  className,
}: KeyboardOverlayProps) {
  // Redraw when the base note, and with it keyMapper, changes
  useAppStore((s) => s.settings.anchorMidi)

  return (
    <div className={cn('space-y-1', className)}>
      {KEYBOARD_ROWS.map((row, rowIndex) => (
        <div key={rowIndex} className="flex gap-1 justify-center items-center">
          <span className="w-8 text-[10px] text-gray-400 text-right mr-1">
            {ROW_LABELS[rowIndex]}
          </span>
          {row.map((code) => {
            const midi = keyMapper.getMidiForCode(code)
            const label = codeToLabel(code)
            const noteName = midi ? midiToNoteNameOnly(midi) : null
            const isBlack = midi ? isBlackKey(midi) : false

            const isSpillover = SPILLOVER_KEYS.has(code)

            return (
              <div
                key={code}
                className={cn(
                  'w-10 h-10 rounded flex flex-col items-center justify-center text-xs',
                  'border transition-colors',
                  midi
                    ? isBlack
                      ? 'bg-gray-800 text-white border-gray-600'
                      : 'bg-white text-gray-800 border-gray-300'
                    : 'bg-gray-100 text-gray-400 border-gray-200',
                  // Spillover keys: dimmed with dashed border to indicate overlap
                  isSpillover && 'opacity-60 border-dashed'
                )}
              >
                <span className="font-mono font-bold">{label}</span>
                {noteName && (
                  <span className={cn('text-[10px]', isBlack ? 'text-gray-400' : 'text-gray-500')}>
                    {noteName}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      ))}
      <p className="text-xs text-gray-500 text-center mt-2">
        Chromatic layout • Dashed keys are overlap zones (same note, easier reach)
      </p>
    </div>
  )
})
