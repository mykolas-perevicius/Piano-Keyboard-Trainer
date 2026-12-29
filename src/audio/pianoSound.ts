import { midiToFrequency } from './midi'

/*
 * The sound of a struck string, worked out from its physics instead of recorded.
 * It is calculated once for each key and then played like a sample, so that many
 * notes at once cost next to nothing.
 */

const MAX_SECONDS = 6
const MAX_PARTIALS = 36
const HIGHEST_PARTIAL = 7500 // Hz
// Where the hammer hits, as a part of the string. Partials with a node there are weak.
const STRIKE_POSITION = 0.12
const SILENCE = 0.001 // -60 dB
const LOUDNESS = 0.22 // RMS of the first quarter of a second, for every key

/** How much further apart the partials are than whole multiples: strings are stiff */
export function getInharmonicity(midi: number): number {
  return Math.exp(0.0926 * midi - 13.64) + Math.exp(-0.0847 * midi - 5.82)
}

/** Frequency of a partial, from 1. The first one is exactly in tune. */
export function getPartialFrequency(midi: number, partial: number): number {
  const stiffness = getInharmonicity(midi)
  return midiToFrequency(midi) * partial * Math.sqrt((1 + stiffness * partial * partial) / (1 + stiffness))
}

/** Add a sine that starts at 0 and dies away, `seconds` being the time to 1/e */
function addPartial(samples: Float32Array, rate: number, frequency: number, level: number, seconds: number): void {
  const angle = (2 * Math.PI * frequency) / rate
  const shrink = Math.exp(-1 / (seconds * rate))
  // Each sample follows from the two before it, which is much faster than Math.sin
  const a = 2 * shrink * Math.cos(angle)
  const b = shrink * shrink
  let previous = 0
  let current = level * shrink * Math.sin(angle)
  const end = Math.min(samples.length, Math.ceil(seconds * rate * Math.log(Math.abs(level) / SILENCE + 1)))
  for (let i = 1; i < end; i++) {
    samples[i] += current
    const next = a * current - b * previous
    previous = current
    current = next
  }
}

/** The soft knock of the hammer and the keybed: a low thump and some dull noise */
function addHammer(samples: Float32Array, rate: number, level: number): void {
  addPartial(samples, rate, 110, level, 0.02)
  let seed = 1
  let dull = 0
  let duller = 0
  const smoothing = 1 - Math.exp((-2 * Math.PI * 1100) / rate)
  const end = Math.min(samples.length, Math.round(0.06 * rate))
  for (let i = 0; i < end; i++) {
    seed = (seed * 16807) % 2147483647 // The same each time
    dull += smoothing * ((seed / 2147483647) * 2 - 1 - dull)
    duller += smoothing * (dull - duller)
    samples[i] += level * 3 * duller * Math.exp(-i / (0.012 * rate))
  }
}

/**
 * Calculate a key of the piano, from the strike until it has died away
 */
export function synthesizePianoNote(midi: number, rate: number): Float32Array {
  // Low strings sound for long, high ones only for a moment
  const decay = Math.min(3, Math.max(0.12, 1.5 * Math.pow(2, (60 - midi) / 14)))
  const samples = new Float32Array(Math.ceil(Math.min(MAX_SECONDS, decay * 9) * rate))

  for (let partial = 1; partial <= MAX_PARTIALS; partial++) {
    const frequency = getPartialFrequency(midi, partial)
    if (partial > 1 && frequency > Math.min(HIGHEST_PARTIAL, rate * 0.45)) break
    const level =
      Math.sin(Math.PI * partial * STRIKE_POSITION) *
      Math.pow(partial, -0.7) *
      Math.exp(-frequency / 4500) *
      (frequency / (frequency + 70)) // A soundboard is too small for the lowest tones
    const seconds = decay / (1 + 0.22 * (partial - 1) + frequency / 4000)
    // The strings of a key are not quite alike. At first they move together and die
    // away fast. What is left of their differences sings on, and beats a little.
    addPartial(samples, rate, frequency, level * 0.78, seconds)
    addPartial(samples, rate, frequency * 1.0004 + 0.05, level * 0.22, seconds * 3.2)
  }

  let energy = 0
  const measured = Math.min(samples.length, Math.round(rate / 4))
  for (let i = 0; i < measured; i++) energy += samples[i] * samples[i]
  const scale = LOUDNESS / Math.sqrt(energy / measured)
  for (let i = 0; i < samples.length; i++) samples[i] *= scale

  addHammer(samples, rate, 0.05)

  // A felt hammer starts softly, and the end is not to be cut off
  const rise = Math.round(0.002 * rate)
  const fall = Math.round(0.1 * rate)
  for (let i = 0; i < rise; i++) samples[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise)
  for (let i = 0; i < fall; i++) samples[samples.length - 1 - i] *= i / fall
  return samples
}

// About 30 MB, enough for more than four octaves
const MAX_KEPT_SECONDS = 320

/**
 * The keys calculated so far, as buffers to play. The ones not used for the longest
 * time make room for others.
 */
export class PianoNotes {
  private context: BaseAudioContext
  private rate: number
  private buffers: Map<number, AudioBuffer> = new Map() // Last used last
  private seconds = 0

  constructor(context: BaseAudioContext) {
    this.context = context
    // The highest partials fit in half the usual rate, for half the work and memory
    this.rate = context.sampleRate >= 44100 ? context.sampleRate / 2 : context.sampleRate
  }

  get(midi: number): AudioBuffer {
    let buffer = this.buffers.get(midi)
    if (buffer) {
      this.buffers.delete(midi)
    } else {
      const samples = synthesizePianoNote(midi, this.rate)
      buffer = this.context.createBuffer(1, samples.length, this.rate)
      buffer.getChannelData(0).set(samples)
      this.seconds += buffer.duration
    }
    this.buffers.set(midi, buffer)

    for (const [oldest, { duration }] of this.buffers) {
      if (this.seconds <= MAX_KEPT_SECONDS) break
      this.buffers.delete(oldest)
      this.seconds -= duration
    }
    return buffer
  }

  /**
   * Calculate the keys most likely to be played, a few ms at a time, so that the
   * first press of each does not have to wait for it. Middle C comes first.
   */
  async warmUp(low: number, high: number): Promise<void> {
    for (let step = 0; step <= high - low; step++) {
      const midi = 60 + (step % 2 ? 1 : -1) * Math.ceil(step / 2)
      await new Promise((resolve) => setTimeout(resolve, 15))
      if (midi >= low && midi <= high && !this.buffers.has(midi)) this.get(midi)
    }
  }
}
