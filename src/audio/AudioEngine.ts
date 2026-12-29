import { startWaveVoice, type Voice } from './Voice'

const MAX_POLYPHONY = 16

export class AudioEngine {
  private context: BaseAudioContext | null = null
  private masterGain: GainNode | null = null
  private voices: Map<number, Voice> = new Map()
  private volume: number = 0.5
  private waveform: OscillatorType = 'triangle'

  /**
   * Set up the sound - must be called after a user gesture. Tests give an
   * OfflineAudioContext.
   */
  initialize(context?: BaseAudioContext): void {
    if (this.context) return

    // Otherwise an iPhone with its ring switch off plays nothing
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'playback'

    this.context = context ?? new AudioContext()
    this.masterGain = this.context.createGain()
    this.masterGain.gain.value = this.volume
    this.masterGain.connect(this.context.destination)

    // Not waited for: during a phone call it can take until the call ends
    this.wake()
  }

  /**
   * Get the sound going again if the browser has paused it, as phones do for a
   * call or another app. Cheap when there is nothing to do. Some browsers only
   * allow it while the player presses something.
   */
  wake(): void {
    const { context } = this
    if (context instanceof AudioContext && context.state !== 'running') context.resume().catch(() => {})
  }

  /**
   * For when the page comes back into view. Safari may then say that the sound is
   * running while its clock stands still. Pausing and resuming gets it going.
   */
  async recover(): Promise<void> {
    this.wake()
    const { context } = this
    if (!(context instanceof AudioContext)) return
    const time = context.currentTime
    await new Promise((resolve) => setTimeout(resolve, 300))
    if (context.state !== 'running' || context.currentTime !== time) return
    await context.suspend().catch(() => {})
    this.wake()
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
    this.wake()

    // If note already playing, stop it first
    this.noteOff(midi)

    // Voice stealing if at max polyphony
    if (this.voices.size >= MAX_POLYPHONY) {
      const oldestMidi = this.findOldestVoice()
      if (oldestMidi !== null) this.noteOff(oldestMidi)
    }

    this.voices.set(midi, startWaveVoice(this.context, this.masterGain, this.waveform, midi, velocity))
    this.updateMasterGain()
  }

  /**
   * Stop a note with release envelope
   */
  noteOff(midi: number): void {
    const voice = this.voices.get(midi)
    if (!voice || !this.context) return

    voice.release(this.context.currentTime)
    this.voices.delete(midi)
    this.updateMasterGain()
  }

  /**
   * Stop all notes immediately (panic button)
   */
  panic(): void {
    if (!this.context) return

    for (const voice of this.voices.values()) voice.silence(this.context.currentTime)
    this.voices.clear()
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
