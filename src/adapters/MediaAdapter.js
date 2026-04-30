/**
 * Base interface for media adapters.
 * Each adapter wraps a specific embedded player (YouTube, Spotify, etc.)
 * and exposes a uniform API for pitch and speed control.
 */
export class MediaAdapter {
  /** @param {HTMLElement} container - The element containing the embedded player */
  constructor(container) {
    if (new.target === MediaAdapter) {
      throw new Error('MediaAdapter is an interface — use a concrete subclass')
    }
    this.container = container
  }

  /** Set playback speed. @param {number} rate - 0.5 to 2.0 */
  setSpeed(rate) { throw new Error('Not implemented') }

  /** Set pitch shift in semitones. @param {number} semitones - -12 to +12 */
  setPitch(semitones) { throw new Error('Not implemented') }

  /** Reset speed and pitch to defaults. */
  reset() { throw new Error('Not implemented') }

  /** Clean up audio graph and event listeners. */
  destroy() { throw new Error('Not implemented') }
}
