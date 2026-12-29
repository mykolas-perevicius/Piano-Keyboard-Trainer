/**
 * Melodies to play along with. All of them were first published long before 1929
 * and are in the public domain; the note data was written out for this app.
 */

export type SongId = 'ode-to-joy' | 'twinkle' | 'frere-jacques' | 'fur-elise'

export interface SongNote {
  midi: number
  start: number // In beats from the beginning
  beats: number // Length
}

export interface Song {
  id: SongId
  title: string
  origin: string
  bpm: number // Beats a minute at full tempo
  notes: SongNote[]
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/**
 * Read a melody written as "C4 D#4:2 -:0.5": note name and octave, or - for a
 * rest, and the length in beats, 1 when left out. Bar lines are ignored.
 */
export function parseMelody(text: string): SongNote[] {
  const notes: SongNote[] = []
  let start = 0
  for (const token of text.split(/[\s|]+/).filter(Boolean)) {
    const match = /^(?:([A-G])(#?)(\d)|-)(?::(\d*\.?\d+))?$/.exec(token)
    const beats = match ? Number(match[4] ?? 1) : 0
    if (!match || !(beats > 0)) throw new Error(`Not a note: ${token}`)
    const [, name, sharp, octave] = match
    if (name) {
      const midi = (Number(octave) + 1) * 12 + SEMITONES[name] + (sharp ? 1 : 0)
      notes.push({ midi, start, beats })
    }
    start += beats
  }
  return notes
}

export const SONGS: Song[] = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    origin: 'Ludwig van Beethoven, 1824',
    bpm: 110,
    notes: parseMelody(`
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 |
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2 |
      D4 D4 E4 C4 | D4 E4:.5 F4:.5 E4 C4 | D4 E4:.5 F4:.5 E4 D4 | C4 D4 G3:2 |
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2
    `),
  },
  {
    id: 'twinkle',
    title: 'Twinkle Twinkle',
    origin: 'French folk tune, 1761',
    bpm: 100,
    notes: parseMelody(`
      C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 |
      G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 |
      C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2
    `),
  },
  {
    id: 'frere-jacques',
    title: 'Frère Jacques',
    origin: 'French round, 18th century',
    bpm: 110,
    notes: parseMelody(`
      C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 |
      G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 |
      C4 G3 C4:2 | C4 G3 C4:2
    `),
  },
  {
    id: 'fur-elise',
    title: 'Für Elise (opening)',
    origin: 'Ludwig van Beethoven, published 1867',
    bpm: 100, // A beat is an eighth note here, three to a bar
    notes: parseMelody(`
      E5:.5 D#5:.5 |
      E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 | A4 -:.5 C4:.5 E4:.5 A4:.5 |
      B4 -:.5 E4:.5 G#4:.5 B4:.5 | C5 -:.5 E4:.5 E5:.5 D#5:.5 |
      E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 | A4 -:.5 C4:.5 E4:.5 A4:.5 |
      B4 -:.5 E4:.5 C5:.5 B4:.5 | A4:2
    `),
  },
]

export function getSong(id: SongId): Song {
  return SONGS.find((song) => song.id === id)!
}
