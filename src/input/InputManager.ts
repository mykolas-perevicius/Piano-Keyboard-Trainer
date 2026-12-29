import { keyMapper } from './KeyMapper'

export interface InputEvents {
  onNoteOn: (midi: number) => void
  onNoteOff: (midi: number) => void
}

const SUSTAIN_CODE = 'Space'

/**
 * InputManager turns key presses, and presses on the on-screen piano, into MIDI
 * events. Prevents key repeat, ignores modifier keys, and cleans up on blur
 * Space works as a sustain pedal: notes let go while it is down sound on until
 * it is up
 */
class InputManager {
  // What is held down (key codes, and the pointers given to press) and the note
  // each one started. The mapping can change while a key is down, so the note to
  // release is remembered rather than looked up again.
  private pressed: Map<string, number> = new Map()
  private sustaining: boolean = false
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
    window.addEventListener('keyup', this.handleKeyUp)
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
    window.removeEventListener('keyup', this.handleKeyUp)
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
    this.pressed.clear()
    this.sustained.clear()
    this.sustaining = false
    for (const midi of notes) {
      this.events?.onNoteOff(midi)
    }
  }

  /**
   * Start a note held by the given source, such as a key code or one finger. A
   * note held by several sources sounds until the last one lets go.
   */
  press(source: string, midi: number): void {
    if (!this.isListening) return

    this.release(source) // In case the end of its last press was missed
    this.pressed.set(source, midi)
    // Played again while sustained: end the old note before the new one
    if (this.sustained.delete(midi)) this.events?.onNoteOff(midi)
    this.events?.onNoteOn(midi)
  }

  /**
   * Let go of whatever the source holds, if anything
   */
  release(source: string): void {
    const midi = this.pressed.get(source)
    if (midi === undefined) return

    this.pressed.delete(source)

    if (this.getPressedNotes().includes(midi)) return
    if (this.sustaining) {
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
   * Press or let go of the sustain pedal
   */
  setSustain(down: boolean): void {
    this.sustaining = down
    if (down) return

    const notes = [...this.sustained]
    this.sustained.clear()
    for (const midi of notes) {
      this.events?.onNoteOff(midi)
    }
  }

  private _handleKeyDown(event: KeyboardEvent): void {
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
    if (event.repeat || this.pressed.has(event.code)) return

    this.press(event.code, midi)
  }

  private _handleKeyUp(event: KeyboardEvent): void {
    if (event.code === SUSTAIN_CODE) {
      this.setSustain(false)
      return
    }

    this.release(event.code)
  }

  private pressSustain(event: KeyboardEvent): void {
    // Leave Space to a focused button, unless the pedal is already down
    if (!this.sustaining && this.isButtonFocused()) return

    // Prevent scrolling the page, for key repeats too
    event.preventDefault()

    // A repeat does not press the pedal again after a blur or Stop All
    if (!event.repeat) this.setSustain(true)
  }

  private _handleBlur(): void {
    // Release all notes when window loses focus
    this.releaseAllNotes()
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
