import { create } from 'zustand'
import { getSong, type SongId } from '@/songs/songs'
import {
  advanceRun,
  getScore,
  playRunNote,
  startRun,
  type PlayAlongRun,
  type PlayedNote,
} from '@/songs/playAlong'
import { loadSongBests, recordSongBest, type SongBests } from '@/lib/songBests'

interface SongState {
  songId: SongId | null
  tempo: number // 1 is full tempo
  run: PlayAlongRun
  attempt: number // Counts the songs started
  lastResult: PlayedNote['result'] | null
  bests: SongBests

  setTempo: (tempo: number) => void
  start: (songId: SongId) => void
  tick: (seconds: number) => void
  play: (midi: number) => PlayedNote
  end: () => void
}

export const useSongStore = create<SongState>((set, get) => ({
  songId: null,
  tempo: 1,
  run: startRun(),
  attempt: 0,
  lastResult: null,
  bests: loadSongBests(),

  setTempo: (tempo) => set({ tempo }),

  start: (songId) =>
    set({ songId, run: startRun(), attempt: get().attempt + 1, lastResult: null }),

  tick: (seconds) => {
    const { songId, tempo, run } = get()
    if (!songId) return
    const { notes, bpm } = getSong(songId)
    set({ run: advanceRun(notes, run, seconds, bpm * tempo) })
  },

  play: (midi) => {
    const { songId, tempo, run, bests } = get()
    if (!songId) return { result: 'ignored', done: true, run }
    const { notes, bpm } = getSong(songId)
    const played = playRunNote(notes, run, midi, bpm * tempo)
    if (played.result === 'ignored') return played

    set({ run: played.run, lastResult: played.result })
    if (played.done) {
      set({ bests: recordSongBest(bests, songId, getScore(played.run, notes.length)) })
    }
    return played
  },

  end: () => set({ songId: null, run: startRun(), lastResult: null }),
}))
