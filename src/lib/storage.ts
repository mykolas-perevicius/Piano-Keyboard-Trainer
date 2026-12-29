const STORAGE_KEY = 'piano-trainer-settings-v1'

import type { Sound } from '@/audio/AudioEngine'
import type { NumberRowMode } from '@/input/keymaps'
import { LESSON_MODE_OPTIONS, type LessonMode } from '@/lessons/LessonEngine'

export interface StoredSettings {
  anchorMidi: number
  volume: number
  waveform: Sound
  showNoteLabels: boolean
  showKeyLabels: boolean
  advanceOnWrong: boolean
  lessonMode: LessonMode
  numberRowMode: NumberRowMode
}

const defaultSettings: StoredSettings = {
  anchorMidi: 48, // C3 - base note for chromatic keyboard layout
  volume: 0.7,
  waveform: 'piano',
  showNoteLabels: true,
  showKeyLabels: true,
  advanceOnWrong: false,
  lessonMode: 'ascending',
  numberRowMode: 'pentatonic', // Fun default - always sounds good!
}

const isValid: { [K in keyof StoredSettings]: (value: unknown) => boolean } = {
  anchorMidi: (v) => Number.isInteger(v),
  volume: (v) => typeof v === 'number' && v >= 0 && v <= 1,
  waveform: (v) => v === 'piano' || v === 'sine' || v === 'triangle',
  showNoteLabels: (v) => typeof v === 'boolean',
  showKeyLabels: (v) => typeof v === 'boolean',
  advanceOnWrong: (v) => typeof v === 'boolean',
  lessonMode: (v) => LESSON_MODE_OPTIONS.some((option) => option.value === v),
  numberRowMode: (v) => v === 'octave' || v === 'major' || v === 'pentatonic',
}

/**
 * Keep the stored fields that are usable, defaults for the rest. An unknown
 * number row mode, for one, would give notes without a pitch.
 */
function withValidFields(stored: Partial<StoredSettings> | null): StoredSettings {
  const settings: StoredSettings = { ...defaultSettings }
  for (const key of Object.keys(isValid) as (keyof StoredSettings)[]) {
    if (isValid[key](stored?.[key])) Object.assign(settings, { [key]: stored?.[key] })
  }
  return settings
}

export function loadSettings(): StoredSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return withValidFields(JSON.parse(stored))
    }
  } catch (e) {
    console.warn('Failed to load settings:', e)
  }
  return defaultSettings
}

export function saveSettings(settings: StoredSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch (e) {
    console.warn('Failed to save settings:', e)
  }
}
