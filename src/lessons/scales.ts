/**
 * Scale definitions for practice lessons
 * Each scale is defined as intervals from the root note
 */

export type ScaleId =
  | 'major'
  | 'natural_minor'
  | 'harmonic_minor'
  | 'melodic_minor'
  | 'pentatonic_major'
  | 'pentatonic_minor'
  | 'blues'
  | 'chromatic'

export interface ScaleDef {
  id: ScaleId
  name: string
  intervals: number[]  // Semitones from root, including octave
  description?: string
}

export const SCALES: Record<ScaleId, ScaleDef> = {
  major: {
    id: 'major',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11, 12],
    description: 'The happy, bright scale. W-W-H-W-W-W-H',
  },
  natural_minor: {
    id: 'natural_minor',
    name: 'Natural Minor',
    intervals: [0, 2, 3, 5, 7, 8, 10, 12],
    description: 'The sad, dark scale. W-H-W-W-H-W-W',
  },
  harmonic_minor: {
    id: 'harmonic_minor',
    name: 'Harmonic Minor',
    intervals: [0, 2, 3, 5, 7, 8, 11, 12],
    description: 'Minor with raised 7th. Exotic sound.',
  },
  melodic_minor: {
    id: 'melodic_minor',
    name: 'Melodic Minor',
    intervals: [0, 2, 3, 5, 7, 9, 11, 12],
    description: 'Minor with raised 6th and 7th ascending.',
  },
  pentatonic_major: {
    id: 'pentatonic_major',
    name: 'Pentatonic Major',
    intervals: [0, 2, 4, 7, 9, 12],
    description: 'Five-note scale. No half steps.',
  },
  pentatonic_minor: {
    id: 'pentatonic_minor',
    name: 'Pentatonic Minor',
    intervals: [0, 3, 5, 7, 10, 12],
    description: 'Minor pentatonic. Common in blues/rock.',
  },
  blues: {
    id: 'blues',
    name: 'Blues',
    intervals: [0, 3, 5, 6, 7, 10, 12],
    description: 'Minor pentatonic + blue note (b5).',
  },
  chromatic: {
    id: 'chromatic',
    name: 'Chromatic',
    intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    description: 'All 12 semitones. Great for finger exercise.',
  },
}

export const SCALE_LIST = Object.values(SCALES)

/**
 * Get scale notes for a given root
 */
export function getScaleNotes(scaleId: ScaleId, rootMidi: number): number[] {
  const scale = SCALES[scaleId]
  return scale.intervals.map((interval) => rootMidi + interval)
}

/**
 * Root note options (C3 to C5)
 */
export const ROOT_NOTE_OPTIONS = [
  { midi: 48, name: 'C3' },
  { midi: 49, name: 'C#3' },
  { midi: 50, name: 'D3' },
  { midi: 51, name: 'D#3' },
  { midi: 52, name: 'E3' },
  { midi: 53, name: 'F3' },
  { midi: 54, name: 'F#3' },
  { midi: 55, name: 'G3' },
  { midi: 56, name: 'G#3' },
  { midi: 57, name: 'A3' },
  { midi: 58, name: 'A#3' },
  { midi: 59, name: 'B3' },
  { midi: 60, name: 'C4' },
  { midi: 61, name: 'C#4' },
  { midi: 62, name: 'D4' },
  { midi: 63, name: 'D#4' },
  { midi: 64, name: 'E4' },
  { midi: 65, name: 'F4' },
  { midi: 66, name: 'F#4' },
  { midi: 67, name: 'G4' },
  { midi: 68, name: 'G#4' },
  { midi: 69, name: 'A4' },
  { midi: 70, name: 'A#4' },
  { midi: 71, name: 'B4' },
  { midi: 72, name: 'C5' },
]
