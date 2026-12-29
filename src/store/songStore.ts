import { create } from 'zustand'
import { getPartNotes, getSong, type BarRange, type SongId, type SongNote } from '@/songs/songs'
import {
  advanceRun,
  getScore,
  playRunNote,
  startRun,
  type PlayAlongRun,
  type PlayedNote,
} from '@/songs/playAlong'
import { loadSongBests, recordSongBest, type SongBests } from '@/lib/songBests'

interface Round {
  number: number // From 1
  score: number
  missed: SongNote[]
}

interface SongState {
  // How to play
  tempo: number // 1 is full tempo
  waits: boolean // For the right key
  part: BarRange | null // To play over and over, null for the whole song once
  setTempo: (tempo: number) => void
  setWaits: (waits: boolean) => void
  setPart: (part: BarRange | null) => void

  // The running or finished song
  songId: SongId | null
  notes: SongNote[] // Those of the part, if there is one
  run: PlayAlongRun
  attempt: number // Counts the songs started
  lastResult: PlayedNote['result'] | 'missed' | null
  lastRound: Round | null // Of the part
  bests: SongBests

  start: (songId: SongId) => void
  // These return whether the song is over
  tick: (seconds: number) => boolean
  play: (midi: number) => { result: PlayedNote['result']; isDone: boolean }
  end: () => void
}

const idle = { notes: [], run: startRun([]), lastResult: null, lastRound: null }

export const useSongStore = create<SongState>((set, get) => {
  const getPace = (songId: SongId) => {
    const { tempo, waits } = get()
    return { bpm: getSong(songId).bpm * tempo, waits }
  }

  // After the last note: start over with a part, or keep the score
  const finishIfOver = (songId: SongId): boolean => {
    const { notes, run, part, lastRound, bests } = get()
    if (run.index < notes.length) return false
    const score = getScore(run, notes.length)
    if (part) {
      const missed = run.missed.map((index) => notes[index])
      set({ run: startRun(notes), lastRound: { number: (lastRound?.number ?? 0) + 1, score, missed } })
      return false
    }
    set({ bests: recordSongBest(bests, songId, score) })
    return true
  }

  return {
    tempo: 1,
    waits: true,
    part: null,
    setTempo: (tempo) => set({ tempo }),
    setWaits: (waits) => set({ waits }),
    setPart: (part) => set({ part }),

    songId: null,
    ...idle,
    attempt: 0,
    bests: loadSongBests(),

    start: (songId) => {
      const { part, attempt } = get()
      const song = getSong(songId)
      const notes = part ? getPartNotes(song, part) : song.notes
      set({ ...idle, songId, notes, run: startRun(notes), attempt: attempt + 1 })
    },

    tick: (seconds) => {
      const { songId, notes, run, lastResult } = get()
      if (!songId || run.index >= notes.length) return false
      const next = advanceRun(notes, run, seconds, getPace(songId))
      set({ run: next, lastResult: next.missed.length > run.missed.length ? 'missed' : lastResult })
      return finishIfOver(songId)
    },

    play: (midi) => {
      const { songId, notes, run } = get()
      if (!songId) return { result: 'ignored', isDone: false }
      const { result, run: next } = playRunNote(notes, run, midi, getPace(songId))
      if (result === 'ignored') return { result, isDone: false }
      set({ run: next, lastResult: result })
      return { result, isDone: finishIfOver(songId) }
    },

    end: () => set({ ...idle, songId: null }),
  }
})
