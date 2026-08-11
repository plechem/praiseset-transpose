# Changelog

## [1.0.1] — 2026-08-11 — Short domain support

### What changed
The extension now runs on Praiseset's short domain `prs.sh` as well as `praiseset.com`.

### Manifest permissions
- `host_permissions` — added `https://prs.sh/*` and `https://*.prs.sh/*`
- `content_scripts` — the Praiseset content script (`src/content.js`) now matches the same two patterns alongside the existing `praiseset.com` patterns

No other permissions changed. The YouTube iframe content script and `web_accessible_resources` are unaffected — both match on the YouTube origin regardless of the parent page.

### Code changes
None. `src/content.js` locates its mount point by element ID and detects the YouTube embed by iframe `src`; there are no hostname checks anywhere in `src/`, so the extension was already domain-agnostic.

### Notes
- Requires the Praiseset ASP side to render `#praiseset-transpose-mount` on `prs.sh` as well, if that domain serves the app directly rather than redirecting to `praiseset.com`.
- Adding a host permission triggers Chrome Web Store re-review. The permission justification should explain that `prs.sh` is Praiseset's own short domain.

---

## [1.0.0] — 2026-04-30 — Formant-preserving pitch shifting

### What changed
Replaced the SoundTouchJS pitch-shifting engine with the [Rubber Band Library](https://breakfastquay.com/rubberband/) (WASM), enabling formant-preserving pitch shifting. Voices no longer sound chipmunk-like when shifted up or boomy when shifted down.

### New features
- **Formant-preserving pitch shifting** — uses Rubber Band's R3/Finer engine with `OptionFormantPreserved`. Vocal formant envelope is kept intact across all shifts.
- **Independent speed and pitch** — speed changes no longer affect pitch (already the case in v0.1.0 via SoundTouch; preserved here). The effective pitch scale sent to Rubber Band compensates for `playbackRate`: `scale = 2^((desiredPitch - 12 * log2(speed)) / 12)`.
- **Switchable engine** — `const PITCH_ENGINE` in `src/content-youtube.js` can be set to `'soundtouch'` to revert to the v0.1.0 engine without any other changes.

### Architecture changes
- `src/audio-processor-rb.js` (new) — drop-in `AudioWorkletProcessor` replacement using Rubber Band WASM. Same `pitch` / `enabled` message interface as `audio-processor.js`, plus a one-time `wasm-buffer` message carrying the WASM `ArrayBuffer`.
- `src/content-youtube.js` — selects processor file and name based on `PITCH_ENGINE`; fetches `rubberband.wasm` via `chrome.runtime.getURL` and transfers the raw `ArrayBuffer` to the worklet (compiled inside the worklet via `WebAssembly.compile(buffer)` — transferring a pre-compiled `WebAssembly.Module` was unreliable in Chrome).
- `vite.config.js` — added `audio-processor-rb.js` to `additionalInputs`; inline `copyRubberbandWasm` plugin copies `rubberband.wasm` from `node_modules/rubberband-wasm/dist/` to `dist/` at bundle time.
- `manifest.json` — added `src/audio-processor-rb.js` and `rubberband.wasm` to `web_accessible_resources`.

### Dependency
- Added `rubberband-wasm` v3.3.0 (Daninet). GPL-2.0.

### Licence change
- Extension licence changed from MIT to **GPL-2.0-only** to satisfy the `rubberband-wasm` GPL-2.0 dependency.
- `LICENSE` file added (SPDX short-form: `GPL-2.0-only`). Copyright Phil Le Cheminant / Canvas (canvas.je).
- Source repository must be publicly accessible before Chrome Web Store submission of this version.

### Known issues / future work
- **Rubber Band startup silence** — ~20–40 frame pipeline fill period when the R3 engine initialises. Imperceptible in practice since setup happens before the user plays the video.
- **Adapter stubs** — unchanged from v0.1.0.
- **No persistence** — unchanged from v0.1.0 (by design).

### Build
```
npm run build   # outputs to dist/
npm test        # 63 unit tests (keyParser + pitchCalculator)
```
`rubberband.wasm` (265 KB) is copied to `dist/` automatically by the build.

### Manifest permissions
- Unchanged from v0.1.0, except `web_accessible_resources` now includes `src/audio-processor-rb.js` and `rubberband.wasm`.

---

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

#### Praiseset side
- `Song.asp` — added `YouTubeKey` property (reads `tblSongs.YouTubeKey` DB column; guarded with `On Error Resume Next` for backward compatibility).
- `song-overview.asp` — declares `#praiseset-transpose-mount` div with `data-audio-key`, `data-selected-key`, `data-song-id` attributes immediately after the YouTube embed card; only rendered when a YouTube ID is present.
- `song-overview-handler.js` — `applySelectedKey()` now updates `transposeMount.dataset.selectedKey = newKey` so the `MutationObserver` fires on keywheel and "most-used key" clicks.

### Known issues / future work
- **ScriptProcessorNode deprecation** — resolved in this version by migrating to `AudioWorkletNode`.
- **SoundTouch startup silence** — a few frames of silence (~2ms) when pitch shift is first enabled while the AudioWorklet pipeline warms up. Imperceptible in normal use.
- **Adapter stubs** — `SpotifyAdapter.js` and `AppleMusicAdapter.js` exist as stubs with `// TODO` notes. Both platforms are sandboxed; Spotify is likely speed-only; Apple Music is untested.
- **No persistence** — all controls reset to metadata-driven defaults on each page load (by design for v1).
- **Privacy policy** — required before Chrome Web Store submission. Addressed in v0.2.0.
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
