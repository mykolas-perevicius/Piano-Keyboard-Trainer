import { useEffect, useMemo, useRef } from 'react'
import { useAppStore } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'
import { useMidiStore } from '@/store/midiStore'
import { useSongStore } from '@/store/songStore'
import { useTakeStore } from '@/store/takeStore'
import { getSong } from '@/songs/songs'
import { getNoteRange, getPianoView, getShiftTo } from '@/lib/pianoLayout'

// Shorter than this, both hands are playing, and following each in turn would flicker
const FOLLOW_AFTER_MS = 2000

/**
 * Which piano keys to show in the given width, with buttons to move an octave
 */
export function usePianoView(width: number) {
  const baseMidi = useAppStore((s) => s.settings.anchorMidi)
  const octaveShift = useAppStore((s) => s.octaveShift)
  const setOctaveShift = useAppStore((s) => s.setOctaveShift)
  const targetNote = useAppStore((s) => s.targetNote)
  const sequence = useLessonStore((s) => s.sequence)
  const songId = useSongStore((s) => s.songId)
  const replay = useTakeStore((s) => s.replay)
  const replayNote = useTakeStore((s) => s.replayNote)

  const lastMidiNote = useMidiStore((s) => s.lastNote)
  const lastSeenAt = useRef(-Infinity)

  const result = useMemo(() => {
    const notes = replay?.notes ?? (songId ? getSong(songId).notes : null)
    const range = getNoteRange(notes ? notes.map(({ midi }) => midi) : sequence)
    const focusNote = replay ? replayNote : targetNote
    const options = { width, baseMidi, octaveShift, range, focusNote }
    const viewAt = (shift: number) => getPianoView({ ...options, octaveShift: shift })
    const view = viewAt(octaveShift)
    // Null when there is nothing more to see that way
    const mover = (step: number) =>
      viewAt(octaveShift + step).low === view.low ? null : () => setOctaveShift(octaveShift + step)
    const shiftTo = (midi: number) => getShiftTo(options, midi)
    return { view, moveDown: mover(-1), moveUp: mover(1), shiftTo }
  }, [width, baseMidi, octaveShift, setOctaveShift, targetNote, sequence, songId, replay, replayNote])

  // Follow a MIDI keyboard, which reaches further than the keys on the screen
  useEffect(() => {
    if (!lastMidiNote || width === 0) return
    const { view, shiftTo } = result
    const { midi } = lastMidiNote
    const now = performance.now()
    if (midi < view.low || midi > view.high) {
      if (now - lastSeenAt.current < FOLLOW_AFTER_MS) return
      setOctaveShift(shiftTo(midi))
    }
    lastSeenAt.current = now
    // Only when a note is played: the player can move the piano in between
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMidiNote])

  return result
}
