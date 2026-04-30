# Praiseset Transpose - Chrome Extension

## Project overview

Build a Chrome extension called **Praiseset Transpose** for publication on the Chrome Web Store. This is an official first-party integration with **Praiseset** (praiseset.com), a worship song planning web app built with Classic ASP, HTML, CSS, JavaScript, HTMX, and Tailwind CSS.

The extension adds pitch-shifting and speed control to embedded YouTube players on the Praiseset song overview panel. Its key feature is **automatic pitch correction**: it reads metadata embedded in the Praiseset page about the original key of the embedded audio and the user's currently selected song key, then automatically calculates and applies the correct pitch shift - so the song plays back in the right key without any manual input from the user.

---

## Target users

Non-technical worship musicians. All UI copy, onboarding, and error states must be simple, warm, and jargon-free. Never surface raw error messages, semitone numbers without context, or technical language. Think "This song is in G - shifting to A for you" not "Pitch offset: +2".

---

## Manifest

Manifest V3 only. Full Chrome Web Store compliance required. No remote code execution. All logic bundled locally. Declare only permissions actually needed - likely `activeTab`, `storage`, and `scripting`. Match patterns restricted to `https://praiseset.com/*` and `https://*.praiseset.com/*` only.

---

## v1 scope: YouTube only

v1 targets YouTube embedded players only. However, **architecture must cleanly support adding Spotify and Apple Music in future releases**. Implement a `MediaAdapter` interface from the start, with the YouTube implementation as the first concrete adapter. Stub out `SpotifyAdapter` and `AppleMusicAdapter` with clear `// TODO` comments and notes on likely technical approach and constraints for each.

---

## UI surface

Controls are injected directly into the Praiseset song panel UI - not a floating overlay, not a browser popup. Praiseset will be modified to provide a designated mount point element when the extension is detected. The extension should:

1. Set a signal on the page when active: `document.documentElement.setAttribute('data-praiseset-transpose', 'installed')`
2. Look for a mount point element (e.g. `#praiseset-transpose-mount`) injected by Praiseset conditionally when that signal is present
3. Degrade gracefully if the mount point is not found - no errors, no broken UI

---

## Metadata contract

**Recommend the best approach** for how Praiseset should expose key metadata to the extension, given that Praiseset is Classic ASP server-rendered with HTMX for dynamic updates. Consider and document the tradeoffs between:

- `data-*` attributes on the song panel container element
- A `window.praiseset` JSON object
- A combination of both

Whatever you recommend, the metadata must include:

- The **original key** of the embedded audio (e.g. `"G"`, `"Bb"`, `"F#"`)
- The **selected key** the user has chosen for this song (e.g. `"A"`, `"Eb"`)
- Optionally a **song ID** for any future persistence needs

The extension must use a `MutationObserver` to detect key changes dynamically, since users can change key without a page reload (via HTMX). Handle missing or malformed metadata gracefully - show a neutral/disabled state, never an error.

---

## Pitch controls

- On/off toggle. Default on when metadata is present and keys differ; default off when keys match
- Slider, range -12 to +12 semitones
- Human-readable label: e.g. "Playing in G - shifted to A (+2 semitones)"
- Auto-calculate pitch shift from chromatic interval between original and selected key
- Handle enharmonic equivalents correctly (Bb = A#, F# = Gb, etc.)
- Prefer the shortest interval (e.g. +5 not -7 for a perfect fourth up)

---

## Speed controls

- Slider only, range 50% to 200%
- Default 100%
- Label showing current value, e.g. "Speed: 85%"

---

## Pitch-shifting engine

Use the highest quality approach achievable under MV3 constraints for YouTube:

- Use the **YouTube IFrame Player API** for playback rate (speed)
- For pitch shifting, intercept and re-route audio via the **Web Audio API**
- Use **SoundTouchJS** or a WASM-based equivalent for time-stretching and pitch-shifting independent of speed
- Research and implement the best available method for handling YouTube's cross-origin iframe constraints under MV3 (e.g. audio context interception via content script injection into the iframe context). Document what you find and any limitations in this file under the Known Constraints section below.

---

## Persistence

Stateless - no persistence between sessions. All controls reset to defaults (or metadata-driven auto values) on each page load. No `chrome.storage` needed for v1.

---

## Visual style

Match Praiseset's existing UI style. Praiseset uses **Tailwind CSS** with standard utility classes. The injected controls should use Tailwind classes consistent with the host page, and where needed, read CSS custom properties from the host page for colour theming. The controls should feel like a native part of the Praiseset UI, not a bolted-on widget.

Important: do not bundle a separate Tailwind stylesheet. Only use classes already present in Praiseset's generated stylesheet to avoid conflicts.

---

## Tech stack

Vanilla JS, HTML, and CSS - consistent with Praiseset's own front-end stack. Use a **Vite-based build pipeline** for bundling and dev ergonomics. Keep the extension lightweight with minimal dependencies (SoundTouchJS or equivalent being the main one).

---

## Project structure

```
/src
  /adapters
    MediaAdapter.js         # Interface/base class
    YouTubeAdapter.js       # v1 implementation
    SpotifyAdapter.js       # Stub with TODO notes
    AppleMusicAdapter.js    # Stub with TODO notes
  /ui
    controls.html           # Injected controls template
    controls.js             # UI logic
    controls.css            # Styles (Tailwind-compatible)
  /core
    keyParser.js            # Key string parsing + enharmonic handling
    pitchCalculator.js      # Semitone interval calculation
    metadataReader.js       # Reads + observes page metadata
  content.js                # Entry point, MutationObserver, mount logic
  background.js             # Service worker (minimal)
manifest.json
/dist                       # Built output
CLAUDE.md                   # This file
README.md
```

---

## Praiseset-side integration guidance

As part of this project, produce a clear implementation guide (not code) for modifying the Praiseset Classic ASP + Tailwind codebase to:

1. Detect the `data-praiseset-transpose="installed"` signal and conditionally render the `#praiseset-transpose-mount` element inside the song panel
2. Output the correct key metadata (in whatever format you have recommended above) from the ASP server-side, populated from the song database
3. Update the selected key metadata dynamically via HTMX when the user changes key within the panel, without a full page reload
4. Add an admin UI note on the song edit page explaining the "embedded audio key" field and why it matters

---

## Build steps

Work through these in order and commit after each one.

1. Scaffold the project with Vite and confirm the build pipeline produces a loadable unpacked extension
2. Implement `manifest.json` with correct MV3 structure and minimum required permissions
3. Implement `keyParser.js` and `pitchCalculator.js` with full enharmonic support - write these test-first
4. Implement `metadataReader.js` with `MutationObserver` support
5. Build the UI shell with pitch and speed controls (Tailwind-styled, non-functional)
6. Implement the `YouTubeAdapter` - start with speed control via IFrame API, then tackle pitch via Web Audio API
7. Wire everything together end-to-end
8. Produce the Praiseset-side integration guide
9. Document known constraints and future adapter notes in the Known Constraints section below

---

## Known constraints

- MV3 service workers have no DOM access - all DOM work happens in content scripts only
- Tailwind classes must match what the host page already loads - do not bundle a separate Tailwind stylesheet
- Never expose technical errors to the user - handle failures silently or with a friendly neutral state
- Privacy policy is live at https://praiseset.com/privacy-policy.asp — include this URL in the Chrome Web Store listing

### YouTube cross-origin audio (investigated, resolved)

The Praiseset YouTube embed (`youtube.com/embed/ID`) is cross-origin from the parent page, so direct `createMediaElementSource()` on the iframe element from the parent content script is not possible.

**Solution:** Inject a second content script (`content-youtube.js`) directly into the YouTube iframe's browsing context via `all_frames: true` in the manifest, with `matches` pointing at `youtube.com/embed/*`. This script runs same-origin to the iframe, so it can access the `<video>` element and call `createMediaElementSource()` freely.

**Communication:** Parent frame sends `postMessage` messages (`PT_SET_SPEED`, `PT_SET_PITCH`, `PT_SET_ENABLED`) to `iframe.contentWindow`. The child content script listens via `window.addEventListener('message', ...)`.

**Speed control:** `video.playbackRate` set directly — no YouTube IFrame API required (and the embed has no `enablejsapi=1` anyway).

**Pitch control:** Web Audio API ScriptProcessorNode + SoundTouchJS. `SoundTouch.pitchSemitones` compensates for the pitch change induced by `playbackRate`: effective semitones = `desiredPitch - 12 * log2(speed)`.

**AudioContext user-gesture:** Created lazily on the video's `play` event, which Chrome accepts as a sufficient user gesture. Pitch processing is unavailable until the user first plays the video.

**ScriptProcessorNode deprecation:** The Web Audio spec deprecated ScriptProcessorNode in favour of AudioWorklet. It remains fully functional in Chrome. Migrate to AudioWorklet if latency (~85ms at 4096-sample buffer/48kHz) becomes a concern in a future release.

**Additional host permissions required:** `https://www.youtube.com/*` and `https://www.youtube-nocookie.com/*` must be declared in `host_permissions` for content script injection into the iframe to work.

### Rubber Band formant-preserving engine (test mode)

A parallel pitch-shifting engine using the [Rubber Band Library](https://breakfastquay.com/rubberband/) (WASM) has been implemented alongside SoundTouchJS for evaluation.

**Switching engines:** Change `const PITCH_ENGINE = 'rubberband'` to `'soundtouch'` in `src/content-youtube.js` and rebuild. That is the only change needed to switch back.

**What it adds:** `OptionFormantPreserved` (Rubber Band R3/Finer engine) keeps the vocal formant envelope intact during pitch shifting — voices don't sound chipmunk-like or boomy when shifted. SoundTouchJS has no formant awareness.

**Architecture:** `src/audio-processor-rb.js` is a drop-in AudioWorklet replacement with the same `pitch` / `enabled` message interface as `audio-processor.js`, plus a one-time `wasm-module` message. The content script (`content-youtube.js`) compiles `rubberband.wasm` via `WebAssembly.compile()` and sends the `WebAssembly.Module` to the worklet via port — the worklet cannot call `fetch()` itself.

**WASM delivery:** `rubberband.wasm` (265 KB) is copied from `node_modules/rubberband-wasm/dist/` to `dist/` by an inline Vite plugin (`copyRubberbandWasm` in `vite.config.js`). It is declared in `web_accessible_resources` so the content script can fetch it.

**Startup latency:** The R3 engine has a short pipeline fill period (~20–40 frames) during which `available()` returns 0 and silence is output. This is imperceptible in practice since setup happens before the user plays the video.

**Licence:** The extension is released under GPL-2.0-only (see `LICENSE`), which satisfies the `rubberband-wasm` GPL-2.0 dependency. Copyright Phil Le Cheminant / Canvas (canvas.je). For Chrome Web Store compliance, the source repository must be publicly accessible — link to it in the store listing description before submitting v0.2.0.

**Build environment note:** The project lives inside a Dropbox folder. Dropbox file locks on `dist/` during active syncing can cause `EBUSY` errors mid-build. A `.dropboxignore` file has been added to exclude `dist/` and `node_modules/` from syncing. If build failures persist, pause Dropbox manually while building, or wait for `.dropboxignore` to take effect after a Dropbox restart.

---

## Future adapters

### Spotify
- Spotify's embedded player is sandboxed
- Direct audio interception may not be reliably achievable under MV3
- Likely ceiling is speed-only control, with a friendly in-UI note explaining pitch shift is unavailable for Spotify tracks
- Document findings here when investigated

### Apple Music
- Similarly sandboxed, possibly more so than Spotify
- Least tested territory for this kind of extension
- Document findings here when investigated
