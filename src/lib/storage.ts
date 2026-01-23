const STORAGE_KEY = 'piano-trainer-settings-v1'

import type { NumberRowMode } from '@/input/keymaps'

export interface StoredSettings {
  anchorMidi: number
  volume: number
  waveform: 'sine' | 'triangle'
  showNoteLabels: boolean
  showKeyLabels: boolean
  advanceOnWrong: boolean
  numberRowMode: NumberRowMode
}

const defaultSettings: StoredSettings = {
  anchorMidi: 48, // C3 - base note for chromatic keyboard layout
  volume: 0.7,
  waveform: 'triangle',
  showNoteLabels: true,
  showKeyLabels: true,
  advanceOnWrong: false,
  numberRowMode: 'pentatonic', // Fun default - always sounds good!
}

export function loadSettings(): StoredSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return { ...defaultSettings, ...JSON.parse(stored) }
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
