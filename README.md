# Praiseset Transpose

A Chrome extension that adds automatic pitch shifting and speed control to embedded YouTube players on [Praiseset](https://praiseset.com) song panels.

## What it does

When you open a song on Praiseset, the extension reads the song's original recorded key and your selected key, then automatically shifts the YouTube playback to match – so the song plays in the right key without any manual input.

- **Automatic pitch correction** – calculates the interval between the recorded key and your selected key and applies it immediately
- **Formant-preserving pitch shifting** – voices stay natural at any pitch, without the "chipmunk" or "boomy" artefacts of naive pitch shifting
- **Manual override** – a slider lets you fine-tune the shift from −12 to +12 semitones
- **Speed control** – independent playback speed slider from 50% to 200%
- **Live key changes** – updates automatically when you change key within the panel, no page reload needed

Controls are injected directly into the Praiseset song panel and styled to match the Praiseset UI.

The extension runs on both `praiseset.com` and Praiseset's short domain `prs.sh`.

## Installation

Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/gjbnnmjhihlhdcmhdghacpldgladcoef/).

## Building from source

Requires [Node.js](https://nodejs.org) 18 or later.

```bash
git clone https://github.com/[your-repo]/praiseset-transpose
cd praiseset-transpose
npm install
npm run build
```

The built extension is output to `dist/`. To load it in Chrome:

1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `dist/` folder

## How it works

The extension injects a content script into the YouTube embed iframe, intercepts the video's audio stream via the Web Audio API, and routes it through an [AudioWorklet](https://developer.chrome.com/blog/audio-worklet/) processor built on the [Rubber Band Library](https://breakfastquay.com/rubberband/) (compiled to WebAssembly). Pitch shifting and speed control are applied independently – changing speed does not affect pitch.

Key and metadata are read from `data-*` attributes on the Praiseset song panel and watched for changes via `MutationObserver`.

## Privacy

This extension does not collect, transmit, or store any user data. It operates entirely locally within the browser. No analytics, no remote requests beyond loading the YouTube embed that Praiseset already loads.

Full privacy policy: [praiseset.com/privacy-policy.asp](https://praiseset.com/privacy-policy.asp)

## Built by

Phil Le Cheminant at [Canvas](https://canvas.je)

## Licence

GPL-2.0-only — see [LICENSE](LICENSE).

This extension incorporates the [Rubber Band Library](https://breakfastquay.com/rubberband/) (© Particular Programs Ltd, GPL-2.0) compiled to WebAssembly via [rubberband-wasm](https://github.com/Daninet/rubberband-wasm).
