import { memo, useEffect, useRef } from 'react'
import { useAppStore } from '@/store/appStore'
import { useSongStore } from '@/store/songStore'
import { getScore, getStars } from '@/songs/playAlong'
import { tickSong } from '@/songs/songProgress'
import { isBlackKey, midiToNoteNameOnly } from '@/audio/midi'
import { getKeyPosition, type PianoView } from '@/lib/pianoLayout'
import { cn } from '@/lib/utils'
import { Stars } from './Stars'

const BEAT_HEIGHT = 56 // px

const RESULT_TEXT = {
  'on-time': 'On time!',
  close: 'Close',
  off: 'Off the beat',
  wrong: 'Wrong key',
  missed: 'Missed one',
  ignored: '',
}

interface FallingNotesProps {
  view: PianoView
  width: number
}

/**
 * The notes of a song falling onto their keys. The bottom edge is where each one
 * is to be played, and where it waits.
 */
export const FallingNotes = memo(function FallingNotes({ view, width }: FallingNotesProps) {
  const notes = useSongStore((s) => s.notes)
  const index = useSongStore((s) => s.run.index)
  const missed = useSongStore((s) => s.run.missed)
  const points = useSongStore((s) => s.run.points)
  const streak = useSongStore((s) => s.run.streak)
  const lastResult = useSongStore((s) => s.lastResult)
  const isComplete = useAppStore((s) => s.mode === 'song-complete')
  const score = useSongStore((s) => getScore(s.run, notes.length))
  const layerRef = useRef<HTMLDivElement>(null)

  // Moves the layer directly, since drawing every note again for each frame is
  // too much for a phone
  useEffect(() => {
    let last = performance.now()
    let clock = useSongStore.getState().run.clock
    let jump = 0 // Beats skipped by an early note, caught up with smoothly
    let frame = 0

    const draw = (now: number) => {
      // A longer gap means that the page was in the background
      const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1)
      last = now

      const skipped = useSongStore.getState().run.clock - clock
      jump = skipped < 0 ? 0 : (jump + skipped) * Math.exp(-12 * seconds)
      tickSong(seconds)
      clock = useSongStore.getState().run.clock

      if (layerRef.current) {
        layerRef.current.style.transform = `translateY(${(clock - jump) * BEAT_HEIGHT}px)`
      }
      if (!isComplete) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [notes, isComplete])

  return (
    <div
      className="relative mx-auto h-44 short:h-28 overflow-hidden rounded-t bg-gray-900 border-b-2 border-green-400"
      style={{ width }}
      data-testid="falling-notes"
    >
      <div ref={layerRef} className="absolute inset-x-0 bottom-0 will-change-transform" aria-hidden="true">
        {notes.map((note, i) => (
          <div
            key={i}
            className={cn(
              'absolute rounded text-xs font-medium text-gray-900 flex items-end justify-center',
              isBlackKey(note.midi) ? 'bg-indigo-400' : 'bg-sky-300',
              i === index && 'bg-green-400',
              i < index && 'opacity-30',
              missed.includes(i) && 'bg-red-400'
            )}
            style={{
              ...getKeyPosition(note.midi, view),
              bottom: note.start * BEAT_HEIGHT,
              height: note.beats * BEAT_HEIGHT - 3,
            }}
          >
            {midiToNoteNameOnly(note.midi)}
          </div>
        ))}
      </div>

      <div className="absolute inset-x-2 top-1 flex justify-between text-sm text-gray-200 pointer-events-none">
        <span>{points} points</span>
        <span data-testid="song-progress">
          {index} / {notes.length}
        </span>
      </div>
      {!isComplete && lastResult && (
        <p className="absolute inset-x-0 top-7 text-center text-sm font-semibold text-gray-100 pointer-events-none">
          {RESULT_TEXT[lastResult]}
          {streak >= 5 && ` ${streak} in a row`}
        </p>
      )}
      {isComplete && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gray-900/80 text-white">
          <Stars count={getStars(score)} />
          <p className="text-3xl font-bold">{score}%</p>
        </div>
      )}
    </div>
  )
})
