import { memo, useCallback } from 'react'
import { PianoKey } from './PianoKey'
import { useAppStore, useActiveNotes, useTargetNote, useWrongNote } from '@/store/appStore'
import { audioEngine } from '@/audio/AudioEngine'
import { isBlackKey } from '@/audio/midi'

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
  const noteOn = useAppStore((s) => s.noteOn)
  const noteOff = useAppStore((s) => s.noteOff)

  // Generate array of MIDI notes
  const allNotes: number[] = []
  for (let midi = PIANO_START; midi <= PIANO_END; midi++) {
    allNotes.push(midi)
  }

  // Separate white and black keys
  const whiteKeys = allNotes.filter((m) => !isBlackKey(m))
  const blackKeys = allNotes.filter((m) => isBlackKey(m))

  // Handle mouse click on key
  const handleKeyClick = useCallback(
    (midi: number) => {
      noteOn(midi)
      audioEngine.noteOn(midi)

      // Release after a short delay for click
      setTimeout(() => {
        noteOff(midi)
        audioEngine.noteOff(midi)
      }, 200)
    },
    [noteOn, noteOff]
  )

  // Calculate black key position based on which white key it's after
  const getBlackKeyOffset = (midi: number): number => {
    const noteInOctave = midi % 12
    // Position offsets for black keys relative to their octave start
    // C# is between C and D, D# between D and E, etc.
    const offsets: Record<number, number> = {
      1: 0.6,   // C# - between C(0) and D(2)
      3: 1.6,   // D# - between D(2) and E(4)
      6: 3.6,   // F# - between F(5) and G(7)
      8: 4.6,   // G# - between G(7) and A(9)
      10: 5.6,  // A# - between A(9) and B(11)
    }
    const octaveOffset = Math.floor((midi - PIANO_START) / 12) * 7
    return (offsets[noteInOctave] ?? 0) + octaveOffset
  }

  return (
    <div className={className}>
      <div className="relative inline-flex bg-gray-800 p-4 rounded-lg shadow-xl">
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
              showKeyLabel={settings.showKeyLabels}
              onClick={() => handleKeyClick(midi)}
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
                showKeyLabel={settings.showKeyLabels}
                onClick={() => handleKeyClick(midi)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})
