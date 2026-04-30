import { MediaAdapter } from './MediaAdapter.js'

/**
 * Spotify embedded player adapter — STUB, not implemented in v1.
 *
 * TODO (future): Spotify's embedded player runs in a sandboxed iframe
 * (origin: open.spotify.com). Cross-origin audio capture faces the same
 * constraints as YouTube but Spotify provides no public IFrame API equivalent,
 * making programmatic playback rate control unreliable.
 *
 * Likely ceiling for v1/v2:
 *   - Speed: not reliably achievable without an official API
 *   - Pitch: not achievable without audio access
 *
 * Recommended approach when investigating:
 *   1. Check whether Spotify's embed JS exposes a postMessage API
 *   2. If not, explore the Web Playback SDK (requires auth, not suitable for embeds)
 *   3. Surface a friendly in-UI note: "Pitch shift isn't available for Spotify tracks"
 */
export class SpotifyAdapter extends MediaAdapter {
  constructor(container) {
    super(container)
    throw new Error('SpotifyAdapter is not implemented in v1')
  }

  setSpeed(_rate) {}
  setPitch(_semitones) {}
  reset() {}
  destroy() {}
}
