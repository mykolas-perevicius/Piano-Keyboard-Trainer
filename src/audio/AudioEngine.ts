import { midiToFrequency } from './midi'

interface Voice {
  oscillator: OscillatorNode
  gainNode: GainNode
  midi: number
  startTime: number
}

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

const MAX_POLYPHONY = 16

class AudioEngine {
  private context: AudioContext | null = null
  private masterGain: GainNode | null = null
  private voices: Map<number, Voice> = new Map()
  private volume: number = 0.5
  private waveform: OscillatorType = 'triangle'
  private envelope: EnvelopeParams = DEFAULT_ENVELOPE

  /**
   * Initialize the AudioContext - must be called after user gesture
   */
  async initialize(): Promise<void> {
    if (this.context) return

    this.context = new AudioContext()
    this.masterGain = this.context.createGain()
    this.masterGain.gain.value = this.volume
    this.masterGain.connect(this.context.destination)

    // Resume context if suspended (browser policy)
    if (this.context.state === 'suspended') {
      await this.context.resume()
    }
  }

  /**
   * Check if audio is initialized and ready
   */
  isReady(): boolean {
    return this.context !== null && this.context.state === 'running'
  }

  /**
   * Set master volume (0-1)
   */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume))
    this.updateMasterGain()
  }

  /**
   * Apply the volume, with some compression for chords: slightly quieter as
   * more notes play. Called whenever the volume or the number of voices changes.
   */
  private updateMasterGain(): void {
    if (!this.context || !this.masterGain) return
    const noteCount = this.voices.size
    const chordScale = noteCount > 1 ? Math.pow(0.85, noteCount - 1) : 1
    // Glide over a few ms, since a jump would click in the notes already sounding
    this.masterGain.gain.setTargetAtTime(
      this.volume * chordScale,
      this.context.currentTime,
      0.01
    )
  }

  /**
   * Set oscillator waveform
   */
  setWaveform(waveform: 'sine' | 'triangle' | 'square' | 'sawtooth'): void {
    this.waveform = waveform
  }

  /**
   * Start a note
   */
  noteOn(midi: number, velocity: number = 0.8): void {
    if (!this.context || !this.masterGain) return

    // Phones pause the sound after a call or a switch to another app
    if (this.context.state !== 'running') this.context.resume().catch(() => {})

    // If note already playing, stop it first
    if (this.voices.has(midi)) {
      this.noteOff(midi)
    }

    // Voice stealing if at max polyphony
    if (this.voices.size >= MAX_POLYPHONY) {
      const oldestMidi = this.findOldestVoice()
      if (oldestMidi !== null) {
        this.noteOff(oldestMidi)
      }
    }

    const now = this.context.currentTime

    // Create oscillator
    const oscillator = this.context.createOscillator()
    oscillator.type = this.waveform
    oscillator.frequency.value = midiToFrequency(midi)

    // Create gain for envelope
    const gainNode = this.context.createGain()
    gainNode.gain.setValueAtTime(0, now)

    // ADSR envelope - Attack and Decay
    const peakGain = velocity
    const sustainGain = velocity * this.envelope.sustain

    gainNode.gain.linearRampToValueAtTime(peakGain, now + this.envelope.attack)
    gainNode.gain.linearRampToValueAtTime(
      sustainGain,
      now + this.envelope.attack + this.envelope.decay
    )

    // Connect and start
    oscillator.connect(gainNode)
    gainNode.connect(this.masterGain)
    oscillator.start(now)

    // Store voice
    this.voices.set(midi, {
      oscillator,
      gainNode,
      midi,
      startTime: now,
    })
    this.updateMasterGain()
  }

  /**
   * Stop a note with release envelope
   */
  noteOff(midi: number): void {
    const voice = this.voices.get(midi)
    if (!voice || !this.context) return

    const now = this.context.currentTime

    // Cancel scheduled values and apply release
    voice.gainNode.gain.cancelScheduledValues(now)
    voice.gainNode.gain.setValueAtTime(voice.gainNode.gain.value, now)
    voice.gainNode.gain.linearRampToValueAtTime(0, now + this.envelope.release)

    // Stop and cleanup after release
    voice.oscillator.stop(now + this.envelope.release + 0.01)
    this.voices.delete(midi)
    this.updateMasterGain()
  }

  /**
   * Stop all notes immediately (panic button)
   */
  panic(): void {
    if (!this.context) return

    const now = this.context.currentTime
    for (const [midi, voice] of this.voices) {
      voice.gainNode.gain.cancelScheduledValues(now)
      voice.gainNode.gain.setValueAtTime(0, now)
      voice.oscillator.stop(now + 0.01)
      this.voices.delete(midi)
    }
    this.updateMasterGain()
  }

  /**
   * Get currently active MIDI notes
   */
  getActiveNotes(): number[] {
    return Array.from(this.voices.keys())
  }

  /**
   * Find the oldest playing voice for voice stealing
   */
  private findOldestVoice(): number | null {
    let oldestMidi: number | null = null
    let oldestTime = Infinity

    for (const [midi, voice] of this.voices) {
      if (voice.startTime < oldestTime) {
        oldestTime = voice.startTime
        oldestMidi = midi
      }
    }

    return oldestMidi
  }
}

// Singleton instance
export const audioEngine = new AudioEngine()
