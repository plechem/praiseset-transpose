import { MediaAdapter } from './MediaAdapter.js'

/**
 * Apple Music embedded player adapter — STUB, not implemented in v1.
 *
 * TODO (future): Apple Music embeds are more tightly sandboxed than Spotify.
 * The MusicKit JS SDK exists but is designed for first-party web apps, not
 * extension-based interception of embedded players.
 *
 * Likely ceiling for v1/v2:
 *   - Speed: not achievable without Apple providing a control surface
 *   - Pitch: not achievable without audio access
 *
 * Recommended approach when investigating:
 *   1. Review MusicKit JS documentation for any embed control hooks
 *   2. Test whether postMessage is accepted by apple.com embed origin
 *   3. If neither works, surface a friendly note in the UI and document
 *      the blocker in CLAUDE.md Known Constraints
 */
export class AppleMusicAdapter extends MediaAdapter {
  constructor(container) {
    super(container)
    throw new Error('AppleMusicAdapter is not implemented in v1')
  }

  setSpeed(_rate) {}
  setPitch(_semitones) {}
  reset() {}
  destroy() {}
}
