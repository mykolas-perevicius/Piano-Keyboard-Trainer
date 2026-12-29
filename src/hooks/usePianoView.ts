import { useMemo } from 'react'
import { useAppStore } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'
import { getNoteRange, getPianoView } from '@/lib/pianoLayout'

/**
 * Which piano keys to show in the given width, with buttons to move an octave
 */
export function usePianoView(width: number) {
  const baseMidi = useAppStore((s) => s.settings.anchorMidi)
  const octaveShift = useAppStore((s) => s.octaveShift)
  const setOctaveShift = useAppStore((s) => s.setOctaveShift)
  const focusNote = useAppStore((s) => s.targetNote)
  const sequence = useLessonStore((s) => s.sequence)

  return useMemo(() => {
    const viewAt = (shift: number) =>
      getPianoView({ width, baseMidi, octaveShift: shift, range: getNoteRange(sequence), focusNote })
    const view = viewAt(octaveShift)
    // Null when there is nothing more to see that way
    const mover = (step: number) =>
      viewAt(octaveShift + step).low === view.low ? null : () => setOctaveShift(octaveShift + step)
    return { view, moveDown: mover(-1), moveUp: mover(1) }
  }, [width, baseMidi, octaveShift, setOctaveShift, focusNote, sequence])
}
