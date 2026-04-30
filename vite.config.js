import { defineConfig } from 'vite'
import { copyFileSync } from 'node:fs'
import webExtension from 'vite-plugin-web-extension'

// Copy the Rubber Band WASM binary to the extension root on each sub-build.
// The content script fetches it via chrome.runtime.getURL('rubberband.wasm').
// Copy errors are swallowed — if the file is already in place from a prior
// build or manual copy, that is fine.
const copyRubberbandWasm = {
  name: 'copy-rubberband-wasm',
  closeBundle() {
    try {
      copyFileSync(
        'node_modules/rubberband-wasm/dist/rubberband.wasm',
        'dist/rubberband.wasm'
      )
    } catch {
      // Harmless if the file is already in place (manual copy or prior build),
      // or if Dropbox/AV has a transient lock on the destination.
    }
  },
}

export default defineConfig({
  plugins: [
    webExtension({
      additionalInputs: [
        'src/audio-processor.js',
        'src/audio-processor-rb.js',
      ],
    }),
    copyRubberbandWasm,
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
