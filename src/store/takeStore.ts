import { create } from 'zustand'
import { addTake, currentTakes, loadTakes, saveTakes, type SavedTake } from '@/lib/savedTakes'
import type { TakeNote } from '@/recording/take'

export interface Replay {
  id: string // Whose play button turns into a stop button
  notes: TakeNote[]
}

interface TakeState {
  takes: SavedTake[]
  add: (notes: TakeNote[]) => void
  remove: (number: number) => void

  isRecording: boolean
  setRecording: (isRecording: boolean) => void

  // What is being played back, and its latest note
  replay: Replay | null
  replayNote: number | null
  setReplay: (replay: Replay | null) => void
  setReplayNote: (midi: number) => void

  // From the page's link: null when it can't be read
  sharedTake: TakeNote[] | null | undefined
  setSharedTake: (notes: TakeNote[] | null | undefined) => void
}

export const useTakeStore = create<TakeState>((set, get) => {
  const update = (takes: SavedTake[]) => {
    saveTakes(takes)
    set({ takes })
  }

  return {
    takes: loadTakes(),
    add: (notes) => update(addTake(currentTakes(get().takes), notes)),
    remove: (number) =>
      update(currentTakes(get().takes).filter((take) => take.number !== number)),

    isRecording: false,
    setRecording: (isRecording) => set({ isRecording }),

    replay: null,
    replayNote: null,
    setReplay: (replay) => set({ replay, replayNote: null }),
    setReplayNote: (midi) => set({ replayNote: midi }),

    sharedTake: undefined,
    setSharedTake: (sharedTake) => set({ sharedTake }),
  }
})
