/**
 * Keyboard to MIDI mapping - Chromatic Sequential Layout with Spillover
 *
 * Uses event.code for physical key position (works across keyboard layouts)
 *
 * Layout: 3 rows × 10 keys = 30 chromatic notes (2.5 octaves)
 * Plus spillover keys and programmable number row
 *
 *   Number row: ` 1 2 3 4 5 6 7 8 9 0 - =  → Programmable (octave/major/pentatonic)
 *   Top row:    q w e r t y u i o p [ ] \  → base+20-29, spillover plays middle row end
 *   Middle row: a s d f g h j k l ; '      → base+10-19, spillover plays bottom row end
 *   Bottom row: z x c v b n m , . /        → base+0-9
 *
 * Spillover keys (overlap zones):
 *   [ ] \ after top row → play base+17, +18, +19 (last 3 of middle)
 *   ' after middle row → plays base+9 (last of bottom)
 *
 * With default base MIDI 48 (C3):
 *   Bottom: C3 to A3  (MIDI 48-57)
 *   Middle: A#3 to G4 (MIDI 58-67)
 *   Top:    G#4 to F5 (MIDI 68-77)
 */

export interface KeyMapping {
  code: string
  midi: number
}

// Row definitions - 10 keys each, left to right
export const BOTTOM_ROW = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'] as const
export const MIDDLE_ROW = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'] as const
export const TOP_ROW = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'] as const

// Spillover keys (right side only) - overlap with row below for ergonomic access
export const TOP_SPILLOVER = ['BracketLeft', 'BracketRight', 'Backslash'] as const
export const MIDDLE_SPILLOVER = ['Quote'] as const

// Number row - programmable with different modes
export const NUMBER_ROW = [
  'Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5',
  'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'
] as const

export type NumberRowMode = 'octave' | 'major' | 'pentatonic'

// Scale intervals from root (13 notes each to match number row length)
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21]
const PENTATONIC_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28]

export const DEFAULT_BASE_MIDI = 48 // C3

/**
 * Generate chromatic sequential keymap with spillover keys
 * Bottom row starts at baseMidi, middle at baseMidi+10, top at baseMidi+20
 * Spillover keys provide alternate access to notes from adjacent rows
 */
export function generateChromaticKeymap(baseMidi: number = DEFAULT_BASE_MIDI): KeyMapping[] {
  const mappings: KeyMapping[] = []

  // Bottom row: base + 0-9
  BOTTOM_ROW.forEach((code, i) => mappings.push({ code, midi: baseMidi + i }))

  // Middle row: base + 10-19
  MIDDLE_ROW.forEach((code, i) => mappings.push({ code, midi: baseMidi + 10 + i }))

  // Top row: base + 20-29
  TOP_ROW.forEach((code, i) => mappings.push({ code, midi: baseMidi + 20 + i }))

  // Spillover: [ ] \ → last 3 of middle row (base+17, +18, +19)
  TOP_SPILLOVER.forEach((code, i) => mappings.push({ code, midi: baseMidi + 17 + i }))

  // Spillover: ' → last of bottom row (base+9)
  MIDDLE_SPILLOVER.forEach((code) => mappings.push({ code, midi: baseMidi + 9 }))

  return mappings
}

/**
 * Generate number row keymap based on mode
 * - octave: Chromatic, extends range above top row (base+30 upward)
 * - major: Major scale intervals from base
 * - pentatonic: Pentatonic scale intervals from base (always sounds good!)
 */
export function generateNumberRowKeymap(
  baseMidi: number,
  mode: NumberRowMode
): KeyMapping[] {
  const mappings: KeyMapping[] = []

  NUMBER_ROW.forEach((code, i) => {
    let midi: number
    switch (mode) {
      case 'octave':
        midi = baseMidi + 30 + i // Chromatic, octave above top row
        break
      case 'major':
        midi = baseMidi + MAJOR_SCALE[i]
        break
      case 'pentatonic':
        midi = baseMidi + PENTATONIC_SCALE[i]
        break
    }
    mappings.push({ code, midi })
  })

  return mappings
}

// Default keymap for backwards compatibility
export const STANDARD_KEYMAP: KeyMapping[] = generateChromaticKeymap(DEFAULT_BASE_MIDI)

/**
 * Build a code-to-midi lookup map
 */
export function buildCodeToMidiMap(mappings: KeyMapping[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const { code, midi } of mappings) {
    // First mapping wins (prioritize middle row over shared keys)
    if (!map.has(code)) {
      map.set(code, midi)
    }
  }
  return map
}

/**
 * Build a midi-to-code lookup map (for showing key labels)
 */
export function buildMidiToCodeMap(mappings: KeyMapping[]): Map<number, string> {
  const map = new Map<number, string>()
  for (const { code, midi } of mappings) {
    // First mapping wins
    if (!map.has(midi)) {
      map.set(midi, code)
    }
  }
  return map
}

/**
 * Convert event.code to a display-friendly key label
 */
export function codeToLabel(code: string): string {
  // Handle letter keys
  if (code.startsWith('Key')) {
    return code.slice(3)
  }
  // Handle digit keys
  if (code.startsWith('Digit')) {
    return code.slice(5)
  }
  // Handle special keys
  const specialKeys: Record<string, string> = {
    'Comma': ',',
    'Period': '.',
    'Slash': '/',
    'Semicolon': ';',
    'Quote': "'",
    'BracketLeft': '[',
    'BracketRight': ']',
    'Backslash': '\\',
    'Minus': '-',
    'Equal': '=',
    'Backquote': '`',
  }
  return specialKeys[code] || code
}
