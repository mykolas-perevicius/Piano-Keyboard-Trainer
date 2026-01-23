import {
  generateChromaticKeymap,
  generateNumberRowKeymap,
  buildCodeToMidiMap,
  buildMidiToCodeMap,
  codeToLabel,
  DEFAULT_BASE_MIDI,
  type NumberRowMode
} from './keymaps'

/**
 * KeyMapper handles the translation between keyboard codes and MIDI notes
 * Supports dynamic base MIDI, transposition, and programmable number row
 */
class KeyMapper {
  private codeToMidi!: Map<string, number>
  private midiToCode!: Map<number, string>
  private transposeOffset: number = 0
  private baseMidi: number = DEFAULT_BASE_MIDI
  private numberRowMode: NumberRowMode = 'pentatonic'

  constructor() {
    this.rebuildMaps()
  }

  /**
   * Set the base MIDI note (lowest note in bottom row)
   * This regenerates all mappings
   */
  setBaseMidi(midi: number): void {
    this.baseMidi = midi
    this.rebuildMaps()
  }

  /**
   * Get current base MIDI
   */
  getBaseMidi(): number {
    return this.baseMidi
  }

  /**
   * Set the number row mode (octave, major, or pentatonic)
   * This regenerates all mappings
   */
  setNumberRowMode(mode: NumberRowMode): void {
    this.numberRowMode = mode
    this.rebuildMaps()
  }

  /**
   * Get current number row mode
   */
  getNumberRowMode(): NumberRowMode {
    return this.numberRowMode
  }

  /**
   * Rebuild internal lookup maps from current baseMidi and numberRowMode
   */
  private rebuildMaps(): void {
    const chromaticMappings = generateChromaticKeymap(this.baseMidi)
    const numberRowMappings = generateNumberRowKeymap(this.baseMidi, this.numberRowMode)
    const allMappings = [...chromaticMappings, ...numberRowMappings]
    this.codeToMidi = buildCodeToMidiMap(allMappings)
    this.midiToCode = buildMidiToCodeMap(allMappings)
  }

  /**
   * Get MIDI note for a keyboard code
   * Returns null if code is not mapped
   */
  getMidiForCode(code: string): number | null {
    const baseMidi = this.codeToMidi.get(code)
    if (baseMidi === undefined) return null
    return baseMidi + this.transposeOffset
  }

  /**
   * Get keyboard code for a MIDI note
   * Returns null if MIDI is not mapped
   */
  getCodeForMidi(midi: number): string | null {
    const baseMidi = midi - this.transposeOffset
    return this.midiToCode.get(baseMidi) ?? null
  }

  /**
   * Get display label for a MIDI note's key
   */
  getLabelForMidi(midi: number): string | null {
    const code = this.getCodeForMidi(midi)
    if (!code) return null
    return codeToLabel(code)
  }

  /**
   * Set transposition offset (in semitones)
   * Positive = higher, negative = lower
   */
  setTranspose(semitones: number): void {
    this.transposeOffset = semitones
  }

  /**
   * Get current transpose offset
   */
  getTranspose(): number {
    return this.transposeOffset
  }

  /**
   * Get the range of playable MIDI notes with current transpose
   */
  getPlayableRange(): { min: number; max: number } {
    const midiNotes = Array.from(this.midiToCode.keys())
    const min = Math.min(...midiNotes) + this.transposeOffset
    const max = Math.max(...midiNotes) + this.transposeOffset
    return { min, max }
  }

  /**
   * Check if a MIDI note is currently playable
   */
  isPlayable(midi: number): boolean {
    const baseMidi = midi - this.transposeOffset
    return this.midiToCode.has(baseMidi)
  }

  /**
   * Get all currently mapped keys
   */
  getAllMappings(): Array<{ code: string; midi: number; label: string }> {
    const mappings: Array<{ code: string; midi: number; label: string }> = []
    for (const [code, baseMidi] of this.codeToMidi) {
      mappings.push({
        code,
        midi: baseMidi + this.transposeOffset,
        label: codeToLabel(code),
      })
    }
    return mappings
  }
}

// Singleton instance
export const keyMapper = new KeyMapper()
