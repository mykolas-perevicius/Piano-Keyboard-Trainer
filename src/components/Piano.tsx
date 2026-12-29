import { memo, type PointerEvent } from 'react'
import { PianoKey } from './PianoKey'
import { useAppStore, useActiveNotes, useTargetNote, useWrongNote } from '@/store/appStore'
import { countWhiteKeys, isBlackKey } from '@/audio/midi'
import { keyMapper } from '@/input/KeyMapper'
import { inputManager } from '@/input/InputManager'

// Piano range: C3 (48) to C6 (84)
const PIANO_START = 48
const PIANO_END = 84

interface PianoProps {
  className?: string
}

export const Piano = memo(function Piano({ className }: PianoProps) {
  const activeNotes = useActiveNotes()
  const targetNote = useTargetNote()
  const wrongNote = useWrongNote()
  const settings = useAppStore((s) => s.settings)

  // Generate array of MIDI notes
  const allNotes: number[] = []
  for (let midi = PIANO_START; midi <= PIANO_END; midi++) {
    allNotes.push(midi)
  }

  // Separate white and black keys
  const whiteKeys = allNotes.filter((m) => !isBlackKey(m))
  const blackKeys = allNotes.filter((m) => isBlackKey(m))

  // Each pointer (the mouse, or one of several fingers) holds its own key
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Main button only; Ctrl+click is a right click on a Mac
    if (event.button !== 0 || event.ctrlKey) return
    const key = (event.target as Element).closest<HTMLElement>('[data-midi]')
    if (!key) return
    // So that letting go outside the piano is noticed too
    event.currentTarget.setPointerCapture(event.pointerId)
    inputManager.press(`pointer-${event.pointerId}`, Number(key.dataset.midi))
  }

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    inputManager.release(`pointer-${event.pointerId}`)
  }

  // A black key is centred (by PianoKey) on the line between two white keys
  const getBlackKeyOffset = (midi: number): number => countWhiteKeys(PIANO_START, midi)

  return (
    <div className={className}>
      <div
        className="relative inline-flex bg-gray-800 p-4 rounded-lg shadow-xl"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {/* White keys */}
        <div className="flex">
          {whiteKeys.map((midi) => (
            <PianoKey
              key={midi}
              midi={midi}
              isActive={activeNotes.has(midi)}
              isTarget={targetNote === midi}
              isWrong={wrongNote === midi}
              showNoteLabel={settings.showNoteLabels}
              keyLabel={settings.showKeyLabels ? keyMapper.getLabelForMidi(midi) : null}
            />
          ))}
        </div>

        {/* Black keys - positioned absolutely */}
        <div className="absolute top-4 left-4 flex">
          {blackKeys.map((midi) => (
            <div
              key={midi}
              className="absolute"
              style={{
                left: `${getBlackKeyOffset(midi) * 48}px`, // 48px = white key width
              }}
            >
              <PianoKey
                midi={midi}
                isActive={activeNotes.has(midi)}
                isTarget={targetNote === midi}
                isWrong={wrongNote === midi}
                showNoteLabel={settings.showNoteLabels}
                keyLabel={settings.showKeyLabels ? keyMapper.getLabelForMidi(midi) : null}
                />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})
