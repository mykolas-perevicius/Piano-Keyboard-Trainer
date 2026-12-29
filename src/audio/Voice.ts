import { midiToFrequency } from './midi'

interface EnvelopeParams {
  attack: number   // seconds
  decay: number    // seconds
  sustain: number  // 0-1 level
  release: number  // seconds
}

const DEFAULT_ENVELOPE: EnvelopeParams = {
  attack: 0.01,    // 10ms
  decay: 0.08,     // 80ms
  sustain: 0.7,
  release: 0.12,   // 120ms
}

/**
 * One sounding note: a source that has been started, and the gain it ends in.
 *
 * That last gain is only for ending the note. It stays at 1 until then, so that
 * the fade always starts from a known value: reading how far an envelope has got
 * does not work in every browser, and a wrong guess clicks.
 */
export class Voice {
  readonly startTime: number
  /** Called when there is nothing more to hear, released or not */
  onEnd: () => void = () => {}
  private source: AudioScheduledSourceNode
  private output: GainNode
  private releaseSeconds: number

  constructor(
    source: AudioScheduledSourceNode,
    nodes: AudioNode[], // Between the source and the output, for cleaning up
    output: GainNode,
    releaseSeconds: number,
    startTime: number
  ) {
    this.source = source
    this.output = output
    this.releaseSeconds = releaseSeconds
    this.startTime = startTime
    // Safari holds on to nodes that stay connected
    source.onended = () => {
      for (const node of [source, ...nodes, output]) node.disconnect()
      this.onEnd()
    }
  }

  /** Let the note die away */
  release(now: number): void {
    this.fade(now, this.releaseSeconds)
  }

  /** Stop at once, as far as that goes without a click */
  silence(now: number): void {
    this.fade(now, 0.01)
  }

  private fade(now: number, seconds: number): void {
    this.output.gain.setValueAtTime(1, now)
    this.output.gain.linearRampToValueAtTime(0, now + seconds)
    this.source.stop(now + seconds + 0.01)
  }
}

/** A plain wave that keeps sounding until it is released */
export function startWaveVoice(
  context: BaseAudioContext,
  destination: AudioNode,
  waveform: OscillatorType,
  midi: number,
  velocity: number
): Voice {
  const now = context.currentTime
  const { attack, decay, sustain, release } = DEFAULT_ENVELOPE

  const oscillator = context.createOscillator()
  oscillator.type = waveform
  oscillator.frequency.value = midiToFrequency(midi)

  const envelope = context.createGain()
  envelope.gain.setValueAtTime(0, now)
  envelope.gain.linearRampToValueAtTime(velocity, now + attack)
  envelope.gain.linearRampToValueAtTime(velocity * sustain, now + attack + decay)

  const output = context.createGain()
  oscillator.connect(envelope).connect(output).connect(destination)
  oscillator.start(now)
  return new Voice(oscillator, [envelope], output, release, now)
}

/** A key of the piano, calculated before, which dies away by itself */
export function startPianoVoice(
  context: BaseAudioContext,
  destination: AudioNode,
  buffer: AudioBuffer,
  midi: number,
  velocity: number
): Voice {
  const now = context.currentTime

  const source = context.createBufferSource()
  source.buffer = buffer

  // A harder strike is brighter as well as louder
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = -3 // dB: no bump
  filter.frequency.value = Math.min(
    context.sampleRate / 2,
    250 + 1.2 * midiToFrequency(midi) + 8000 * Math.pow(velocity, 2.5)
  )

  const level = context.createGain()
  level.gain.value = Math.pow(velocity, 1.6)

  const output = context.createGain()
  source.connect(filter).connect(level).connect(output).connect(destination)
  source.start(now)
  // The dampers take a little longer on the long strings
  const release = 0.12 + 0.0025 * Math.max(0, 108 - midi)
  return new Voice(source, [filter, level], output, release, now)
}
