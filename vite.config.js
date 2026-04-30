import { defineConfig } from 'vite'
import { copyFileSync, readdirSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import webExtension from 'vite-plugin-web-extension'

function copyDirSafe(src, dest) {
  try { mkdirSync(dest, { recursive: true }) } catch {}
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = join(src, entry.name)
    const destPath = join(dest, entry.name)
    try {
      if (entry.isDirectory()) copyDirSafe(srcPath, destPath)
      else copyFileSync(srcPath, destPath)
    } catch {}
  }
}

// Replaces Vite's built-in public/ copy (disabled via copyPublicDir: false)
// with a version that swallows EBUSY errors from Dropbox file locks.
const copyPublicFiles = {
  name: 'copy-public-files',
  closeBundle() {
    copyDirSafe('public', 'dist')
  },
}

const copyRubberbandWasm = {
  name: 'copy-rubberband-wasm',
  closeBundle() {
    try {
      copyFileSync(
        'node_modules/rubberband-wasm/dist/rubberband.wasm',
        'dist/rubberband.wasm'
      )
    } catch {}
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
    copyPublicFiles,
    copyRubberbandWasm,
  ],
  build: {
    copyPublicDir: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
