import { create } from 'zustand'
import { inputManager } from '@/input/InputManager'
import { MidiInput, type MidiDevice, type MidiStatus } from '@/input/MidiInput'

interface MidiState {
  status: MidiStatus
  devices: MidiDevice[]
  // The latest note, for the on-screen piano to follow. A new object each time.
  lastNote: { midi: number } | null
  connect: () => void
}

export const useMidiStore = create<MidiState>((set) => {
  const midiInput = new MidiInput(inputManager, {
    onStatus: (status) => set({ status }),
    onDevices: (devices) => set({ devices }),
    onNote: (midi) => set({ lastNote: { midi } }),
  })

  return {
    status: 'off',
    devices: [],
    lastNote: null,
    connect: () => void midiInput.connect(),
  }
})
