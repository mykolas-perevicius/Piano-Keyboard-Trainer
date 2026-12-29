import { useEffect, useRef, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PianoKey } from './PianoKey'
import { SustainButton } from './SustainButton'
import { FallingNotes } from './FallingNotes'
import { Button } from '@/components/ui/button'
import { useAppStore, useActiveNotes, useTargetNote, useWrongNote } from '@/store/appStore'
import { useLessonStore } from '@/store/lessonStore'
import { useSongStore } from '@/store/songStore'
import { useTakeStore } from '@/store/takeStore'
import { useElementWidth } from '@/hooks/useElementWidth'
import { usePianoView } from '@/hooks/usePianoView'
import { countWhiteKeys, midiToNoteName } from '@/audio/midi'
import { getKeyPosition } from '@/lib/pianoLayout'
import { keyMapper } from '@/input/KeyMapper'
import { inputManager } from '@/input/InputManager'

const pointerSource = (event: PointerEvent) => `pointer-${event.pointerId}`

/** The note of the piano key an element belongs to */
function getMidiOf(element: Element | null): number | null {
  const key = element?.closest<HTMLElement>('[data-midi]')
  return key ? Number(key.dataset.midi) : null
}

export function Piano() {
  const activeNotes = useActiveNotes()
  const targetNote = useTargetNote()
  const wrongNote = useWrongNote()
  const settings = useAppStore((s) => s.settings)
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const { view, moveDown, moveUp } = usePianoView(width)
  const keysWidth = view.keyWidth * countWhiteKeys(view.low, view.high)
  const songId = useSongStore((s) => s.songId)
  const pianoRef = useRef<HTMLDivElement>(null)

  // On a small screen the buttons that start these, also once more, are below the piano
  const isPractising = useAppStore((s) => s.mode === 'lesson-active' || s.mode === 'song-active')
  const sequence = useLessonStore((s) => s.sequence)
  const attempt = useSongStore((s) => s.attempt)
  const isRecordingOrReplaying = useTakeStore((s) => s.isRecording || s.replay !== null)
  useEffect(() => {
    if (isPractising || isRecordingOrReplaying) pianoRef.current?.scrollIntoView({ block: 'nearest' })
  }, [isPractising, sequence, attempt, isRecordingOrReplaying])

  const notes: number[] = []
  for (let midi = view.low; midi <= view.high; midi++) notes.push(midi)

  // Each pointer (the mouse, or one of several fingers) holds its own key
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Main button only; Ctrl+click is a right click on a Mac
    if (event.button !== 0 || event.ctrlKey) return
    const midi = getMidiOf(event.target as Element)
    if (midi === null) return
    // So that letting go outside the piano is noticed too
    event.currentTarget.setPointerCapture(event.pointerId)
    inputManager.press(pointerSource(event), midi)
  }

  // Slide over the keys to play them all. Not in lessons and songs, where a finger
  // that rolls onto the next key would count as a wrong note.
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const source = pointerSource(event)
    const held = inputManager.getNoteOf(source)
    if (held === null || isPractising) return
    const midi = getMidiOf(document.elementFromPoint(event.clientX, event.clientY))
    if (midi !== null && midi !== held) inputManager.press(source, midi)
  }

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    inputManager.release(pointerSource(event))
  }

  return (
    <div ref={pianoRef} data-testid="piano" className="bg-gray-800 p-2 sm:p-4 rounded-lg shadow-xl select-none">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1 text-sm text-gray-300">
          <Button
            variant="dark"
            size="icon"
            onClick={moveDown ?? undefined}
            disabled={!moveDown}
            aria-label="Lower octave"
          >
            <ChevronLeft />
          </Button>
          <span className="w-16 text-center" data-testid="piano-range">
            {width > 0 && `${midiToNoteName(view.low)}–${midiToNoteName(view.high)}`}
          </span>
          <Button
            variant="dark"
            size="icon"
            onClick={moveUp ?? undefined}
            disabled={!moveUp}
            aria-label="Higher octave"
          >
            <ChevronRight />
          </Button>
        </div>
        <SustainButton />
      </div>

      <div ref={ref}>
        {width > 0 && songId && <FallingNotes songId={songId} view={view} width={keysWidth} />}
        {width > 0 && (
          <div
            // touch-none: a finger on the keys neither scrolls nor zooms the page
            className="relative mx-auto h-40 phone:h-52 short:h-36 touch-none"
            style={{ width: keysWidth }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd} // In case neither of these came
            onContextMenu={(event) => event.preventDefault()} // Also a long press
          >
            {notes.map((midi) => (
              <PianoKey
                key={midi}
                midi={midi}
                {...getKeyPosition(midi, view)}
                isActive={activeNotes.has(midi)}
                isTarget={targetNote === midi}
                isWrong={wrongNote === midi}
                showNoteLabel={settings.showNoteLabels}
                keyLabel={settings.showKeyLabels ? keyMapper.getLabelForMidi(midi) : null}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
