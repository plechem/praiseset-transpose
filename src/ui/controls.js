import { calculateSemitones } from '../core/pitchCalculator.js'
import { parseKey, keyName } from '../core/keyParser.js'

function injectStyles() {
  if (document.getElementById('pt-styles')) return
  const style = document.createElement('style')
  style.id = 'pt-styles'
  style.textContent = `
    #praiseset-transpose-mount .pt-grid {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 0 0 0.75rem 0;
    }
    @media (max-width: 767px) {
      #praiseset-transpose-mount .pt-grid {
        padding: 0;
      }
    }
    @media (min-width: 640px) {
      #praiseset-transpose-mount .pt-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        column-gap: 1.5rem;
        align-items: start;
      }
    }
    #praiseset-transpose-mount input[type="range"],
    #praiseset-transpose-mount input[type="checkbox"] {
      accent-color: #84cc16;
    }
    #praiseset-transpose-mount .pt-label {
      font-size: 0.875rem;
      font-weight: 500;
    }
    #praiseset-transpose-mount .pt-range-cap {
      font-size: 0.75rem;
      color: #6b7280;
      width: 1.5rem;
    }
    #praiseset-transpose-mount .pt-label-detail {
      font-size: 0.75rem;
      font-weight: 400;
      color: #9ca3af;
    }
    #praiseset-transpose-mount .pt-label-muted {
      opacity: 0.4;
    }
    @media (min-width: 1024px) {
      #praiseset-transpose-mount {
        grid-column: span 2;
      }
    }
  `
  document.head.appendChild(style)
}

/**
 * Render (or re-render) the transpose controls into the mount point.
 * Safe to call multiple times — replaces existing content.
 * Preserves the current playback speed across re-renders (e.g. key changes).
 * @param {HTMLElement} mount
 * @param {import('../core/metadataReader.js').SongMetadata} metadata
 * @param {import('../adapters/MediaAdapter.js').MediaAdapter|null} adapter
 */
export function mountControls(mount, metadata, adapter) {
  injectStyles()

  const semitones = calculateSemitones(metadata.audioKey, metadata.selectedKey)
  const hasMetadata = semitones !== null
  const needsShift = hasMetadata && semitones !== 0
  const speedPct = Math.round((adapter?._speed ?? 1.0) * 100)

  mount.innerHTML = buildHTML({
    semitones: semitones ?? 0,
    pitchEnabled: needsShift,
    hasMetadata,
    audioKey: metadata.audioKey,
    selectedKey: metadata.selectedKey,
    speedPct,
  })

  if (adapter) {
    adapter.setPitch(semitones ?? 0)
    adapter.setEnabled(needsShift)
  }

  bindEvents(mount, adapter)
}

function buildHTML({ semitones, pitchEnabled, hasMetadata, audioKey, selectedKey, speedPct }) {
  const pitchLabel = hasMetadata && audioKey && selectedKey
    ? buildPitchLabel(audioKey, selectedKey, semitones)
    : 'Pitch shift'

  return `
    <div class="pt-grid">

      <div class="flex flex-col gap-2">
        <label class="flex items-center gap-2 cursor-pointer select-none pt-label">
          <input
            type="checkbox"
            id="pt-pitch-toggle"
            class="rounded"
            ${pitchEnabled ? 'checked' : ''}
            ${!hasMetadata ? 'disabled' : ''}
          />
          <span id="pt-pitch-label">${pitchLabel}</span>
        </label>
        <div class="flex items-center gap-3">
          <span class="pt-range-cap text-right">-12</span>
          <input
            type="range"
            id="pt-pitch-slider"
            min="-12" max="12" step="1"
            value="${semitones}"
            class="flex-1"
            ${!hasMetadata ? 'disabled' : ''}
          />
          <span class="pt-range-cap">+12</span>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <span class="pt-label" id="pt-speed-label">Speed: ${speedPct}%</span>
        <div class="flex items-center gap-3">
          <span class="pt-range-cap text-right">50%</span>
          <input
            type="range"
            id="pt-speed-slider"
            min="50" max="200" step="5"
            value="${speedPct}"
            class="flex-1"
          />
          <span class="pt-range-cap">2×</span>
        </div>
      </div>

    </div>
  `
}

function buildPitchLabel(audioKey, selectedKey, semitones) {
  if (semitones === 0) return `Playing in ${audioKey} <span class="pt-label-detail">(original key)</span>`
  const abs = Math.abs(semitones)
  const direction = semitones > 0 ? 'up' : 'down'
  const unit = abs === 1 ? 'semitone' : 'semitones'
  return `Playing in ${selectedKey} <span class="pt-label-detail">(${abs} ${unit} ${direction})</span>`
}

function bindEvents(mount, adapter) {
  const pitchToggle = mount.querySelector('#pt-pitch-toggle')
  const pitchSlider = mount.querySelector('#pt-pitch-slider')
  const pitchLabel  = mount.querySelector('#pt-pitch-label')
  const speedSlider = mount.querySelector('#pt-speed-slider')
  const speedLabel  = mount.querySelector('#pt-speed-label')

  speedSlider?.addEventListener('input', () => {
    const pct = parseInt(speedSlider.value, 10)
    speedLabel.textContent = `Speed: ${pct}%`
    adapter?.setSpeed(pct / 100)
  })

  const audioKeyIndex = parseKey(mount.dataset.audioKey)

  pitchSlider?.addEventListener('input', () => {
    const val = parseInt(pitchSlider.value, 10)
    const abs = Math.abs(val)
    const direction = val > 0 ? 'up' : 'down'
    const unit = abs === 1 ? 'semitone' : 'semitones'
    const resultKey = audioKeyIndex !== null ? keyName(audioKeyIndex + val) : null
    if (val === 0) {
      pitchLabel.innerHTML = resultKey
        ? `Playing in ${resultKey} <span class="pt-label-detail">(original key)</span>`
        : 'No pitch shift'
    } else {
      pitchLabel.innerHTML = resultKey
        ? `Playing in ${resultKey} <span class="pt-label-detail">(${abs} ${unit} ${direction})</span>`
        : `${abs} ${unit} ${direction}`
    }
    adapter?.setPitch(val)
  })

  pitchLabel?.classList.toggle('pt-label-muted', !pitchToggle?.checked)

  pitchToggle?.addEventListener('change', () => {
    const active = pitchToggle.checked
    if (pitchSlider) pitchSlider.disabled = !active
    pitchLabel?.classList.toggle('pt-label-muted', !active)
    adapter?.setEnabled(active)
    if (active) {
      adapter?.setPitch(parseInt(pitchSlider?.value ?? '0', 10))
    }
  })
}
