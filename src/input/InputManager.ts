import { keyMapper } from './KeyMapper'

export interface InputEvents {
  onNoteOn: (midi: number, velocity?: number) => void // Velocity from 0 to 1
  onNoteOff: (midi: number) => void
  onSustain?: (down: boolean) => void // The pedal went down or came up
}

const SUSTAIN_CODE = 'Space'
// Sources of the computer keyboard start with this
const KEY_PREFIX = 'key-'
/** Sources of MIDI keyboards start with this */
export const MIDI_PREFIX = 'midi-'

/**
 * InputManager turns key presses, and presses on the on-screen piano and on MIDI
 * keyboards, into note events. Prevents key repeat, ignores modifier keys, and
 * cleans up on blur.
 * Space works as a sustain pedal: notes let go while it is down sound on until
 * it is up
 */
export class InputManager {
  // What is held down (computer keys, and the sources given to press) and the note
  // each one started. The mapping can change while a key is down, so the note to
  // release is remembered rather than looked up again.
  private pressed: Map<string, number> = new Map()
  // What holds the sustain pedal down. It is up when the last one lets go.
  private pedals: Set<string> = new Set()
  // Notes no key holds any more, kept sounding by the pedal
  private sustained: Set<number> = new Set()
  private events: InputEvents | null = null
  private isListening: boolean = false

  // Bound handlers for proper cleanup
  private handleKeyDown = this._handleKeyDown.bind(this)
  private handleKeyUp = this._handleKeyUp.bind(this)
  private handleBlur = this._handleBlur.bind(this)
  private handleVisibilityChange = this._handleVisibilityChange.bind(this)

  /**
   * Start listening for keyboard events
   */
  start(events: InputEvents): void {
    if (this.isListening) return

    this.events = events
    this.isListening = true

    // Capture: claim mapped keys before a focused control (e.g. a select's
    // type-ahead) reacts to them
    window.addEventListener('keydown', this.handleKeyDown, true)
    window.addEventListener('keyup', this.handleKeyUp, true)
    window.addEventListener('blur', this.handleBlur)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
  }

  /**
   * Stop listening for keyboard events
   */
  stop(): void {
    if (!this.isListening) return

    this.releaseAllNotes()
    this.isListening = false

    window.removeEventListener('keydown', this.handleKeyDown, true)
    window.removeEventListener('keyup', this.handleKeyUp, true)
    window.removeEventListener('blur', this.handleBlur)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
  }

  /**
   * Get currently pressed MIDI notes
   */
  getPressedNotes(): number[] {
    return [...new Set(this.pressed.values())]
  }

  /**
   * Release all currently pressed and sustained notes, and the pedal
   */
  releaseAllNotes(): void {
    const notes = [...this.getPressedNotes(), ...this.sustained]
    const wasSustaining = this.pedals.size > 0
    this.pressed.clear()
    this.sustained.clear()
    this.pedals.clear()
    for (const midi of notes) {
      this.events?.onNoteOff(midi)
    }
    if (wasSustaining) this.events?.onSustain?.(false)
  }

  /**
   * Let go of everything held by sources that start with the prefix
   */
  releaseAllOf(prefix: string): void {
    this.releaseWhere((source) => source.startsWith(prefix))
  }

  private releaseWhere(matches: (source: string) => boolean): void {
    for (const source of [...this.pressed.keys()]) {
      if (matches(source)) this.release(source)
    }
    for (const source of [...this.pedals]) {
      if (matches(source)) this.setSustain(source, false)
    }
  }

  /**
   * Start a note held by the given source, such as a key code or one finger. A
   * note held by several sources sounds until the last one lets go.
   */
  press(source: string, midi: number, velocity?: number): void {
    if (!this.isListening) return

    this.release(source) // In case the end of its last press was missed
    this.pressed.set(source, midi)
    // Played again while sustained: end the old note before the new one
    if (this.sustained.delete(midi)) this.events?.onNoteOff(midi)
    this.events?.onNoteOn(midi, velocity)
  }

  /**
   * Let go of whatever the source holds, if anything
   */
  release(source: string): void {
    const midi = this.pressed.get(source)
    if (midi === undefined) return

    this.pressed.delete(source)

    if (this.getPressedNotes().includes(midi)) return
    if (this.pedals.size > 0) {
      this.sustained.add(midi)
      return
    }
    this.events?.onNoteOff(midi)
  }

  /**
   * The note the source holds, if any
   */
  getNoteOf(source: string): number | null {
    return this.pressed.get(source) ?? null
  }

  /**
   * Press or let go of the sustain pedal with the given source, as in press
   */
  setSustain(source: string, down: boolean): void {
    if (!this.isListening) return

    const wasSustaining = this.pedals.size > 0
    if (down) this.pedals.add(source)
    else this.pedals.delete(source)
    const isSustaining = this.pedals.size > 0
    if (isSustaining === wasSustaining) return

    this.events?.onSustain?.(isSustaining)
    if (isSustaining) return

    const notes = [...this.sustained]
    this.sustained.clear()
    for (const midi of notes) {
      this.events?.onNoteOff(midi)
    }
  }

  private _handleKeyDown(event: KeyboardEvent): void {
    // A Mac tells of no other key coming up while Command is down
    if (event.key === 'Meta') this.releaseAllOf(KEY_PREFIX)

    // Ignore if modifier keys are held
    if (event.metaKey || event.ctrlKey || event.altKey) return

    // Ignore if focus is in an input element
    if (this.isInputFocused()) return

    if (event.code === SUSTAIN_CODE) {
      this.pressSustain(event)
      return
    }

    const midi = keyMapper.getMidiForCode(event.code)
    if (midi === null) return

    // Prevent default to avoid browser shortcuts, for key repeats too
    // (Firefox opens quick find on / and ')
    event.preventDefault()

    // Ignore if event is repeat (key held down) or already pressed
    const source = KEY_PREFIX + event.code
    if (event.repeat || this.pressed.has(source)) return

    this.press(source, midi)
  }

  private _handleKeyUp(event: KeyboardEvent): void {
    const source = KEY_PREFIX + event.code
    if (event.code === SUSTAIN_CODE) this.setSustain(source, false)
    else this.release(source)
  }

  private pressSustain(event: KeyboardEvent): void {
    // Leave Space to a focused button, unless it is already the pedal
    const source = KEY_PREFIX + event.code
    if (!this.pedals.has(source) && this.isButtonFocused()) return

    // Prevent scrolling the page, for key repeats too
    event.preventDefault()

    // A repeat does not press the pedal again after a blur or Stop All
    if (!event.repeat) this.setSustain(source, true)
  }

  private _handleBlur(): void {
    // Without the focus the end of a key press goes unnoticed. MIDI keyboards need
    // no focus.
    this.releaseWhere((source) => !source.startsWith(MIDI_PREFIX))
  }

  private _handleVisibilityChange(): void {
    // Release all notes when tab becomes hidden
    if (document.hidden) {
      this.releaseAllNotes()
    }
  }

  private isButtonFocused(): boolean {
    // Piano keys are out of the tab order and react to the pointer only, so one
    // that was just clicked does not need Space
    return document.activeElement?.matches('button:not([tabindex="-1"])') ?? false
  }

  private isInputFocused(): boolean {
    const activeElement = document.activeElement
    if (!activeElement) return false

    const tagName = activeElement.tagName.toLowerCase()
    return (
      tagName === 'input' ||
      tagName === 'textarea' ||
      tagName === 'select' ||
      (activeElement as HTMLElement).isContentEditable ||
      // An open select list, which has its own type-ahead
      activeElement.closest('[role="listbox"]') !== null
    )
  }
}

// Singleton instance
export const inputManager = new InputManager()
