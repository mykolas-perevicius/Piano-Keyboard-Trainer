import { PIANO_HIGH, PIANO_LOW } from '@/lib/pianoLayout'
import { MIDI_PREFIX, type InputManager } from './InputManager'

export type MidiStatus =
  | 'off'
  | 'connecting' // The browser may be asking the player for permission
  | 'on'
  | 'unsupported' // Safari, for one, has no Web MIDI
  | 'denied'
  | 'failed'

export interface MidiDevice {
  id: string
  name: string
  isBusy: boolean // Taken by another program, which on Windows keeps others out
}

interface MidiListener {
  onStatus: (status: MidiStatus) => void
  onDevices: (devices: MidiDevice[]) => void
  onNote: (midi: number) => void // Also after it went to the input manager
}

type NoteTarget = Pick<InputManager, 'press' | 'release' | 'releaseAllOf' | 'setSustain'>

// Message types, in the upper half of the first byte. The lower half is the channel.
const NOTE_OFF = 0x80
const NOTE_ON = 0x90
const CONTROL_CHANGE = 0xb0
// Control change numbers
const SUSTAIN_PEDAL = 64
const ALL_SOUND_OFF = 120
const ALL_NOTES_OFF = 123

/**
 * Plays what comes from MIDI keyboards through the input manager, like the computer
 * keys and the pointer. Each key of each keyboard is a source of its own there.
 */
export class MidiInput {
  private access: MIDIAccess | null = null
  private isConnecting = false
  private inputs: Map<string, MIDIInput> = new Map()
  private busy: Set<string> = new Set()
  private target: NoteTarget
  private listener: MidiListener

  constructor(target: NoteTarget, listener: MidiListener) {
    this.target = target
    this.listener = listener
  }

  /**
   * Listen to all MIDI keyboards, now and as they are plugged in. The browser may
   * ask for permission, so call this only when the player wants it.
   */
  async connect(): Promise<void> {
    if (this.access || this.isConnecting) return
    if (typeof navigator.requestMIDIAccess !== 'function') {
      this.listener.onStatus('unsupported')
      return
    }

    this.isConnecting = true
    this.listener.onStatus('connecting')
    try {
      this.access = await navigator.requestMIDIAccess()
    } catch (e) {
      const { name } = e as Error
      this.listener.onStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed')
      return
    } finally {
      this.isConnecting = false
    }
    this.access.onstatechange = () => this.updateInputs()
    this.listener.onStatus('on')
    this.updateInputs()
  }

  /** Take on what was plugged in, and let go of what was unplugged */
  private updateInputs(): void {
    const present = [...(this.access?.inputs.values() ?? [])].filter(({ state }) => state === 'connected')

    for (const [id, input] of this.inputs) {
      if (present.includes(input)) continue
      input.onmidimessage = null
      this.inputs.delete(id)
      this.busy.delete(id)
      this.target.releaseAllOf(this.prefix(id)) // Unplugged with keys down
    }
    for (const input of present) {
      if (this.inputs.has(input.id)) continue
      this.inputs.set(input.id, input)
      input.onmidimessage = ({ data }) => data && this.handleMessage(input.id, data)
      // Listening opens the port by itself, but does not tell when that fails
      input.open().catch(() => {
        this.busy.add(input.id)
        this.listDevices()
      })
    }
    this.listDevices()
  }

  private listDevices(): void {
    this.listener.onDevices(
      [...this.inputs.values()].map(({ id, name }) => ({
        id,
        name: name || 'MIDI keyboard',
        isBusy: this.busy.has(id),
      }))
    )
  }

  private handleMessage(id: string, [status, number, value]: Uint8Array): void {
    const type = status & 0xf0
    const channel = `${this.prefix(id)}${status & 0x0f}/`

    // Many keyboards send a note with no velocity in place of a note off
    if (type === NOTE_ON && value > 0) {
      // Pads and controllers can send notes that are not on a piano
      if (number < PIANO_LOW || number > PIANO_HIGH) return
      this.target.press(channel + number, number, value / 127)
      this.listener.onNote(number)
    } else if (type === NOTE_ON || type === NOTE_OFF) {
      this.target.release(channel + number)
    } else if (type === CONTROL_CHANGE && number === SUSTAIN_PEDAL) {
      this.target.setSustain(`${channel}pedal`, value >= 64)
    } else if (type === CONTROL_CHANGE && (number === ALL_SOUND_OFF || number === ALL_NOTES_OFF)) {
      this.target.releaseAllOf(channel)
    }
  }

  private prefix(id: string): string {
    return `${MIDI_PREFIX}${id}/`
  }
}
