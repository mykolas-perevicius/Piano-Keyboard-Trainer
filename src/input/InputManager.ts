import { keyMapper } from './KeyMapper'

export interface InputEvents {
  onNoteOn: (midi: number) => void
  onNoteOff: (midi: number) => void
}

/**
 * InputManager handles keyboard input and translates to MIDI events
 * Prevents key repeat, ignores modifier keys, and cleans up on blur
 */
class InputManager {
  private pressedCodes: Set<string> = new Set()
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

    window.addEventListener('keydown', this.handleKeyDown)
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

    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    window.removeEventListener('blur', this.handleBlur)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
  }

  /**
   * Get currently pressed MIDI notes
   */
  getPressedNotes(): number[] {
    const notes: number[] = []
    for (const code of this.pressedCodes) {
      const midi = keyMapper.getMidiForCode(code)
      if (midi !== null) notes.push(midi)
    }
    return notes
  }

  /**
   * Release all currently pressed notes
   */
  releaseAllNotes(): void {
    for (const code of this.pressedCodes) {
      const midi = keyMapper.getMidiForCode(code)
      if (midi !== null) {
        this.events?.onNoteOff(midi)
      }
    }
    this.pressedCodes.clear()
  }

  private _handleKeyDown(event: KeyboardEvent): void {
    // Ignore if event is repeat (key held down)
    if (event.repeat) return

    // Ignore if modifier keys are held
    if (event.metaKey || event.ctrlKey || event.altKey) return

    // Ignore if focus is in an input element
    if (this.isInputFocused()) return

    const midi = keyMapper.getMidiForCode(event.code)
    if (midi === null) return

    // Prevent default to avoid browser shortcuts
    event.preventDefault()

    // Ignore if already pressed (shouldn't happen, but safety check)
    if (this.pressedCodes.has(event.code)) return

    this.pressedCodes.add(event.code)
    this.events?.onNoteOn(midi)
  }

  private _handleKeyUp(event: KeyboardEvent): void {
    const midi = keyMapper.getMidiForCode(event.code)
    if (midi === null) return

    // Only release if we tracked this key
    if (!this.pressedCodes.has(event.code)) return

    this.pressedCodes.delete(event.code)
    this.events?.onNoteOff(midi)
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

  private isInputFocused(): boolean {
    const activeElement = document.activeElement
    if (!activeElement) return false

    const tagName = activeElement.tagName.toLowerCase()
    return (
      tagName === 'input' ||
      tagName === 'textarea' ||
      tagName === 'select' ||
      (activeElement as HTMLElement).isContentEditable
    )
  }
}

// Singleton instance
export const inputManager = new InputManager()
