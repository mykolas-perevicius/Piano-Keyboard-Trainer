import { getTakeEvents, type TakeNote } from './take'

interface ReplayHandlers {
  onNoteOn: (midi: number) => void
  onNoteOff: (midi: number) => void
  onEnd: () => void // Not called when stopped
}

// A phone can freeze a page for a while. Notes later than this are not caught up
// with all at once: the rest of the take moves back instead.
const MAX_DELAY_MS = 300

/**
 * Play a take in real time. Returns a function that stops it and lets go of the
 * notes still held.
 */
export function replay(
  notes: TakeNote[],
  { onNoteOn, onNoteOff, onEnd }: ReplayHandlers,
  now: () => number = () => performance.now()
): () => void {
  const events = getTakeEvents(notes)
  const held = new Set<number>()
  let startedAt = now()
  let next = 0
  let timer: ReturnType<typeof setTimeout>

  // Each wait is measured from the start, so that delays do not add up
  const run = () => {
    const delay = now() - startedAt - events[next].at
    if (delay > MAX_DELAY_MS) startedAt += delay
    const time = now() - startedAt
    for (; next < events.length && events[next].at <= time; next++) {
      const { midi, on } = events[next]
      if (on) {
        held.add(midi)
        onNoteOn(midi)
      } else {
        held.delete(midi)
        onNoteOff(midi)
      }
    }
    if (next < events.length) timer = setTimeout(run, events[next].at - time)
    else onEnd()
  }
  timer = setTimeout(run, 0)

  return () => {
    clearTimeout(timer)
    for (const midi of held) onNoteOff(midi)
    held.clear()
  }
}
