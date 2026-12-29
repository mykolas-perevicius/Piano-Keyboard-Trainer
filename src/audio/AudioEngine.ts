import { createLimiter, createSoftClip } from './dynamics'
import { PianoNotes } from './pianoSound'
import { startPianoVoice, startWaveVoice, type Voice } from './Voice'

/** The piano, or a plain wave */
export type Sound = 'piano' | 'triangle' | 'sine'

const MAX_POLYPHONY = 16
// Its voices are cheap, and with the pedal down a voice cut short is noticed
const MAX_PIANO_POLYPHONY = 32

/*
 * voices ─┬─ piano: limiter ──────────────┬─ volume ─ soft clip ─ speaker
 *         └─ waves: quieter in chords ────┘
 */

export class AudioEngine {
  private context: BaseAudioContext | null = null
  private masterGain: GainNode | null = null
  private limiter: DynamicsCompressorNode | null = null
  private waveGain: GainNode | null = null
  private pianoNotes: PianoNotes | null = null
  private voices: Map<number, Voice> = new Map()
  private volume: number = 0.5
  private sound: Sound = 'piano'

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
    const softClip = createSoftClip(this.context)
    this.masterGain.connect(softClip.input)
    softClip.output.connect(this.context.destination)

    this.waveGain = this.context.createGain()
    this.waveGain.connect(this.masterGain)
    this.limiter = createLimiter(this.context)
    this.limiter.connect(this.masterGain)
    this.pianoNotes = new PianoNotes(this.context)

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
    // Glide over a few ms, since a jump would click in the notes already sounding
    if (this.context) this.masterGain?.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.01)
  }

  /**
   * Turn the plain waves down a little as more notes play. The piano has the
   * limiter for that.
   */
  private updateWaveGain(): void {
    const noteCount = this.voices.size
    const chordScale = noteCount > 1 ? Math.pow(0.85, noteCount - 1) : 1
    if (this.context) this.waveGain?.gain.setTargetAtTime(chordScale, this.context.currentTime, 0.01)
  }

  /**
   * Set the sound of the notes from now on
   */
  setSound(sound: Sound): void {
    this.sound = sound
    if (sound === 'piano') void this.pianoNotes?.warmUp(43, 84)
  }

  /**
   * Start a note
   */
  noteOn(midi: number, velocity: number = 0.8): void {
    if (!this.context) return
    this.wake()

    // If note already playing, stop it first
    this.noteOff(midi)

    // Voice stealing if at max polyphony
    if (this.voices.size >= (this.sound === 'piano' ? MAX_PIANO_POLYPHONY : MAX_POLYPHONY)) {
      const oldestMidi = this.findOldestVoice()
      if (oldestMidi !== null) this.noteOff(oldestMidi)
    }

    const voice = this.startVoice(midi, velocity)
    if (!voice) return
    voice.onEnd = () => {
      if (this.voices.get(midi) !== voice) return
      this.voices.delete(midi)
      this.updateWaveGain()
    }
    this.voices.set(midi, voice)
    this.updateWaveGain()
  }

  private startVoice(midi: number, velocity: number): Voice | null {
    const { context, limiter, waveGain, pianoNotes, sound } = this
    if (!context || !limiter || !waveGain || !pianoNotes) return null
    if (sound !== 'piano') return startWaveVoice(context, waveGain, sound, midi, velocity)
    return startPianoVoice(context, limiter, pianoNotes.get(midi), midi, velocity)
  }

  /**
   * Stop a note with release envelope
   */
  noteOff(midi: number): void {
    const voice = this.voices.get(midi)
    if (!voice || !this.context) return

    voice.release(this.context.currentTime)
    this.voices.delete(midi)
    this.updateWaveGain()
  }

  /**
   * Stop all notes immediately (panic button)
   */
  panic(): void {
    if (!this.context) return

    for (const voice of this.voices.values()) voice.silence(this.context.currentTime)
    this.voices.clear()
    this.updateWaveGain()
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
