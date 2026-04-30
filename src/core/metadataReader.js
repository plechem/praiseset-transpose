/**
 * Reads song key metadata from the #praiseset-transpose-mount element.
 *
 * Expected attributes on the mount element (set by Praiseset ASP):
 *   data-audio-key    — original key of the embedded audio recording (never changes)
 *   data-selected-key — key the user has currently selected (updated by JS on key change)
 *   data-song-id      — optional, for future persistence
 *
 * Praiseset integration note:
 *   When applySelectedKey(newKey) is called in song-overview-handler.js, it must
 *   also update the mount element:
 *     document.getElementById('praiseset-transpose-mount')
 *       ?.setAttribute('data-selected-key', newKey)
 *   This fires the MutationObserver and triggers a UI refresh.
 */

const MOUNT_ID = 'praiseset-transpose-mount'

/**
 * @typedef {Object} SongMetadata
 * @property {string|null} audioKey    - Original key of the embedded audio
 * @property {string|null} selectedKey - Key the user has chosen
 * @property {string|null} songId      - Optional song ID for future persistence
 */

/**
 * Read metadata from the mount element's data attributes.
 * Returns null fields gracefully if the element or attributes are absent.
 * @returns {SongMetadata}
 */
export function readMetadata() {
  const mount = document.getElementById(MOUNT_ID)
  if (!mount) return { audioKey: null, selectedKey: null, songId: null }

  return {
    audioKey:    mount.dataset.audioKey    || null,
    selectedKey: mount.dataset.selectedKey || null,
    songId:      mount.dataset.songId      || null,
  }
}

/**
 * Watch the mount element for key attribute changes.
 * Calls onChange with fresh metadata whenever data-audio-key or data-selected-key changes.
 * @param {function(SongMetadata): void} onChange
 * @returns {MutationObserver}
 */
export function observeMetadata(onChange) {
  const attrObserver = new MutationObserver(() => onChange(readMetadata()))

  function tryObserve() {
    const mount = document.getElementById(MOUNT_ID)
    if (!mount) return false
    attrObserver.observe(mount, {
      attributes: true,
      attributeFilter: ['data-audio-key', 'data-selected-key'],
    })
    return true
  }

  if (!tryObserve()) {
    // Mount not in DOM yet — wait for it to appear (e.g. HTMX swap)
    const domObserver = new MutationObserver(() => {
      if (tryObserve()) domObserver.disconnect()
    })
    domObserver.observe(document.body, { childList: true, subtree: true })
  }

  return attrObserver
}
