import { readMetadata, observeMetadata } from './core/metadataReader.js'
import { mountControls } from './ui/controls.js'
import { YouTubeAdapter } from './adapters/YouTubeAdapter.js'

document.documentElement.setAttribute('data-praiseset-transpose', 'installed')

let adapter = null
let metadataObserver = null

function getOrCreateAdapter() {
  if (adapter) return adapter
  const hasYouTube = !!document.querySelector(
    'iframe[src*="youtube.com/embed"], iframe[src*="youtube-nocookie.com/embed"]'
  )
  if (hasYouTube) adapter = new YouTubeAdapter(document.body)
  return adapter
}

function onMountFound(mount) {
  // Clean up from any previous song panel
  metadataObserver?.disconnect()
  metadataObserver = null
  if (adapter) { adapter.destroy(); adapter = null }

  const metadata = readMetadata()
  mountControls(mount, metadata, getOrCreateAdapter())

  // Watch for key changes on this mount (fired by applySelectedKey in Praiseset JS)
  metadataObserver = observeMetadata((updated) => {
    const m = document.getElementById('praiseset-transpose-mount')
    if (m) mountControls(m, updated, getOrCreateAdapter())
  })
}

// Persistent watcher — the mount is injected by morphToPanel() after the content
// script has already run, so a one-shot DOMContentLoaded check always misses it.
// This observer fires every time a song panel (or a new one) is injected.
const panelWatcher = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue
      const mount = node.id === 'praiseset-transpose-mount'
        ? node
        : node.querySelector?.('#praiseset-transpose-mount')
      if (mount) { onMountFound(mount); return }
    }
  }
})

panelWatcher.observe(document.documentElement, { childList: true, subtree: true })

// Handle the unlikely case where the mount is already in the DOM on script load
const existing = document.getElementById('praiseset-transpose-mount')
if (existing) onMountFound(existing)

// When the YouTube iframe content script finishes loading it sends PT_READY,
// because the initial PT_SET_ENABLED is sent before the iframe has loaded.
window.addEventListener('message', (event) => {
  if (event.data?.type === 'PT_READY' && adapter) {
    adapter.sendCurrentState()
  }
})
