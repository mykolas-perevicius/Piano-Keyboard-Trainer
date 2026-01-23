/**
 * MIDI note utilities
 * MIDI note 60 = Middle C (C4)
 * MIDI note 69 = A4 = 440 Hz
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/**
 * Convert MIDI note number to frequency in Hz
 * Formula: f = 440 * 2^((midi - 69) / 12)
 */
export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/**
 * Convert MIDI note number to note name with octave
 * e.g., 60 -> "C4", 69 -> "A4", 61 -> "C#4"
 */
export function midiToNoteName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1
  const noteIndex = midi % 12
  return `${NOTE_NAMES[noteIndex]}${octave}`
}

/**
 * Get just the note name without octave
 * e.g., 60 -> "C", 61 -> "C#"
 */
export function midiToNoteNameOnly(midi: number): string {
  return NOTE_NAMES[midi % 12]
}

/**
 * Determine if a MIDI note is a white or black key
 * Black keys are: C#, D#, F#, G#, A# (indices 1, 3, 6, 8, 10)
 */
export function getNoteColor(midi: number): 'white' | 'black' {
  const noteIndex = midi % 12
  const blackKeys = [1, 3, 6, 8, 10]
  return blackKeys.includes(noteIndex) ? 'black' : 'white'
}

/**
 * Check if a MIDI note is a black key
 */
export function isBlackKey(midi: number): boolean {
  return getNoteColor(midi) === 'black'
}

/**
 * Get the position of a note within its octave (0-6 for white keys)
 */
export function getWhiteKeyIndex(midi: number): number {
  const noteIndex = midi % 12
  // Map: C=0, D=1, E=2, F=3, G=4, A=5, B=6
  const whiteKeyMap: Record<number, number> = {
    0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6
  }
  return whiteKeyMap[noteIndex] ?? -1
}

/**
 * Count white keys in a MIDI range
 */
export function countWhiteKeys(startMidi: number, endMidi: number): number {
  let count = 0
  for (let midi = startMidi; midi <= endMidi; midi++) {
    if (getNoteColor(midi) === 'white') count++
  }
  return count
}
