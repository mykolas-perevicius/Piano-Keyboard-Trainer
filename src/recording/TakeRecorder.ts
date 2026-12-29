import { MAX_TAKE_MS, MAX_TAKE_NOTES, type TakeNote } from './take'

const now = () => performance.now()

/**
 * Notes down what is played, from the first note on. Times are in ms.
 */
export class TakeRecorder {
  private recording = false
  private firstNoteAt: number | null = null
  private notes: TakeNote[] = []
  // Notes still held, by MIDI number
  private open: Map<number, TakeNote> = new Map()

  start(): void {
    this.recording = true
    this.firstNoteAt = null
    this.notes = []
    this.open.clear()
  }

  /** Stop, and get the notes. They are empty when nothing was played. */
  finish(time: number = now()): TakeNote[] {
    this.recording = false
    for (const midi of [...this.open.keys()]) this.close(midi, time)
    return this.notes
  }

  noteOn(midi: number, time: number = now()): void {
    if (!this.recording) return
    this.close(midi, time) // Played again on a second key
    if (this.isFull(time)) return
    this.firstNoteAt ??= time
    const note = { midi, start: time - this.firstNoteAt, duration: 0 }
    this.notes.push(note)
    this.open.set(midi, note)
  }

  noteOff(midi: number, time: number = now()): void {
    if (this.recording) this.close(midi, time)
  }

  /** ms since the first note */
  getLength(time: number = now()): number {
    return this.firstNoteAt === null ? 0 : time - this.firstNoteAt
  }

  isFull(time: number = now()): boolean {
    return this.notes.length >= MAX_TAKE_NOTES || this.getLength(time) >= MAX_TAKE_MS - 1000
  }

  private close(midi: number, time: number): void {
    const note = this.open.get(midi)
    if (!note || this.firstNoteAt === null) return
    note.duration = Math.min(time - this.firstNoteAt, MAX_TAKE_MS - 100) - note.start
    this.open.delete(midi)
  }
}

export const takeRecorder = new TakeRecorder()
