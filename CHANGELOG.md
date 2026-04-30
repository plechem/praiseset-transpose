# Changelog

## [0.1.0] — 2026-04-29 — First working build

### What was built
Full end-to-end Chrome extension (MV3) for praiseset.com that adds automatic pitch-shifting and speed control to embedded YouTube song players.

### Features
- **Auto pitch shift** — reads `data-audio-key` and `data-selected-key` from the `#praiseset-transpose-mount` element, calculates the chromatic interval, and applies it automatically on page load. Toggle defaults on when a shift is needed, off when keys already match.
- **Key change sync** — when the user changes key via the keywheel or "Your most-used key" panel, the transpose controls update instantly (no page reload). Driven by a `MutationObserver` watching `data-selected-key` attribute changes on the mount element.
- **Manual pitch slider** — ±12 semitones, overrides the auto value.
- **Speed slider** — 50%–200%, independent of pitch. Uses `video.playbackRate` directly; `HTMLMediaElement.preservesPitch` (default `true`) keeps the browser's own pitch correction in place, so SoundTouch only needs to apply the desired semitone shift — no speed compensation formula needed.
- **Speed preserved on key change** — re-rendering the controls on key change reads `adapter._speed` so the slider doesn't reset to 100%.
- **Responsive layout** — pitch and speed controls sit side-by-side at 640px–1023px; stacked on portrait mobile and wide desktop (where the media column is narrow).

### Architecture

#### Extension side
- `src/content.js` — sets `data-praiseset-transpose="installed"` signal; persistent `MutationObserver` (`panelWatcher`) detects the `#praiseset-transpose-mount` element injected by `morphToPanel()`; sets up `YouTubeAdapter` and `metadataReader` observer; handles `PT_READY` race-condition handshake.
- `src/content-youtube.js` — injected into YouTube `embed` iframes (`all_frames: true`); creates `AudioContext` lazily on the video's first `play` event; loads `audio-processor.js` via `chrome.runtime.getURL`; wires `AudioWorkletNode`; receives `PT_SET_SPEED / PT_SET_PITCH / PT_SET_ENABLED` via `postMessage`; sends `PT_READY` when loaded.
- `src/audio-processor.js` — `AudioWorkletProcessor` running in the dedicated audio thread; imports SoundTouchJS; implements push/pull bridge (`LiveAudioSource`) between the Web Audio push model and SoundTouch's pull model; handles bypass in-process (no audio graph reconnection needed on toggle).
- `src/adapters/YouTubeAdapter.js` — forwards commands to the iframe via `postMessage`; stores `_speed`, `_pitch`, `_enabled` for `sendCurrentState()` on `PT_READY`.
- `src/core/keyParser.js` — parses key strings with enharmonic equivalents (Bb = A#, F# = Gb, etc.).
- `src/core/pitchCalculator.js` — shortest chromatic interval, range −6 to +6 semitones.
- `src/core/metadataReader.js` — reads `data-audio-key` / `data-selected-key` / `data-song-id` from the mount element; `observeMetadata()` watches for attribute changes.
- `src/ui/controls.js` — renders controls into the mount point; injects a scoped `<style id="pt-styles">` into `<head>` once (avoids Tailwind dependency for responsive layout); re-render on key change preserves current speed.

#### Praiseset side (Classic ASP)
- `Song.asp` — added `YouTubeKey` property (reads `tblSongs.YouTubeKey` DB column; guarded with `On Error Resume Next` for backward compatibility).
- `song-overview.asp` — declares `#praiseset-transpose-mount` div with `data-audio-key`, `data-selected-key`, `data-song-id` attributes immediately after the YouTube embed card; only rendered when a YouTube ID is present.
- `song-overview-handler.js` — `applySelectedKey()` now updates `transposeMount.dataset.selectedKey = newKey` so the `MutationObserver` fires on keywheel and "most-used key" clicks.

### Known issues / future work
- **ScriptProcessorNode deprecation** — resolved in this version by migrating to `AudioWorkletNode`.
- **SoundTouch startup silence** — a few frames of silence (~2ms) when pitch shift is first enabled while the AudioWorklet pipeline warms up. Imperceptible in normal use.
- **Adapter stubs** — `SpotifyAdapter.js` and `AppleMusicAdapter.js` exist as stubs with `// TODO` notes. Both platforms are sandboxed; Spotify is likely speed-only; Apple Music is untested.
- **No persistence** — all controls reset to metadata-driven defaults on each page load (by design for v1).
- **Privacy policy** — required before Chrome Web Store submission. Must be hosted at a public URL and entered in the store listing.
- **Icons** — declared in manifest as `icons/icon20.png`, `icons/icon48.png`, `icons/icon128.png` (sourced from `public/icons/`). The 20px file is declared at size `16`; Chrome scales it gracefully.

### Build
```
npm run build   # outputs to dist/
npm test        # 63 unit tests (keyParser + pitchCalculator)
```
Zip `dist/` and upload to the Chrome Web Store developer dashboard.

### Manifest permissions
- `activeTab`, `scripting`
- `host_permissions`: `praiseset.com`, `*.praiseset.com`, `youtube.com`, `youtube-nocookie.com`
- `web_accessible_resources`: `src/audio-processor.js` (accessible to YouTube origins)
