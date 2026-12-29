import { create } from 'zustand'
import { loadSettings, saveSettings, type StoredSettings } from '@/lib/storage'

export type AppMode =
  | 'init'
  | 'free-play'
  | 'lesson-idle'
  | 'lesson-active'
  | 'lesson-complete'
  | 'song-active'
  | 'song-complete'

export type Settings = StoredSettings

interface AppState {
  // App mode
  mode: AppMode
  setMode: (mode: AppMode) => void

  // Audio state
  audioEnabled: boolean
  setAudioEnabled: (enabled: boolean) => void

  // Currently pressed notes (MIDI numbers)
  activeNotes: Set<number>
  noteOn: (midi: number) => void
  noteOff: (midi: number) => void
  clearActiveNotes: () => void

  // Whether the sustain pedal is down, whatever holds it
  isSustaining: boolean
  setSustaining: (isSustaining: boolean) => void

  // Settings
  settings: Settings
  updateSettings: (updates: Partial<Settings>) => void

  // Octaves the on-screen piano is moved from where it starts
  octaveShift: number
  setOctaveShift: (shift: number) => void

  // Lesson target note (for highlighting on piano)
  targetNote: number | null
  setTargetNote: (note: number | null) => void

  // Wrong note flash
  wrongNote: number | null
  flashWrongNote: (midi: number) => void
}

const initialSettings = loadSettings()

export const useAppStore = create<AppState>((set, get) => ({
  // Mode
  mode: 'init',
  setMode: (mode) => set({ mode }),

  // Audio
  audioEnabled: false,
  setAudioEnabled: (enabled) => set({ audioEnabled: enabled }),

  // Active notes
  activeNotes: new Set(),
  noteOn: (midi) =>
    set((state) => ({
      activeNotes: new Set([...state.activeNotes, midi]),
    })),
  noteOff: (midi) =>
    set((state) => {
      const newNotes = new Set(state.activeNotes)
      newNotes.delete(midi)
      return { activeNotes: newNotes }
    }),
  clearActiveNotes: () => set({ activeNotes: new Set() }),

  // Sustain pedal
  isSustaining: false,
  setSustaining: (isSustaining) => set({ isSustaining }),

  // Settings
  settings: initialSettings,
  updateSettings: (updates) =>
    set((state) => {
      const newSettings = { ...state.settings, ...updates }
      saveSettings(newSettings)
      return { settings: newSettings }
    }),

  // Piano view
  octaveShift: 0,
  setOctaveShift: (shift) => set({ octaveShift: shift }),

  // Target note for lessons
  targetNote: null,
  setTargetNote: (note) => set({ targetNote: note }),

  // Wrong note flash
  wrongNote: null,
  flashWrongNote: (midi) => {
    set({ wrongNote: midi })
    setTimeout(() => {
      // Only clear if it's still the same note
      if (get().wrongNote === midi) {
        set({ wrongNote: null })
      }
    }, 200)
  },
}))

// Selector hooks for common access patterns
export const useMode = () => useAppStore((s) => s.mode)
export const useSettings = () => useAppStore((s) => s.settings)
export const useActiveNotes = () => useAppStore((s) => s.activeNotes)
export const useTargetNote = () => useAppStore((s) => s.targetNote)
export const useWrongNote = () => useAppStore((s) => s.wrongNote)
