/**
 * Injected into YouTube embed iframes (youtube.com/embed/*, youtube-nocookie.com/embed/*).
 *
 * Handles:
 *   Speed — sets video.playbackRate directly (no YouTube IFrame API needed)
 *   Pitch — Web Audio API AudioWorkletNode + SoundTouchJS (in audio-processor.js)
 *
 * Communication: receives postMessage from the parent frame content script.
 * Message types: PT_SET_SPEED | PT_SET_PITCH | PT_SET_ENABLED
 *
 * Cross-origin audio: this script runs inside the YouTube iframe (same origin as
 * the video element), so createMediaElementSource() works without CORS issues.
 *
 * AudioContext user-gesture requirement: the AudioContext is created lazily on
 * the video's first 'play' event, which counts as a user gesture in Chrome.
 *
 * Audio graph: source → AudioWorkletNode → destination (always connected).
 * The worklet handles pitch-shift/bypass internally via postMessage on its port,
 * so no audio graph reconnection is needed when toggling pitch shift on/off.
 *
 * Pitch compensation: HTMLMediaElement.preservesPitch defaults to true, so the
 * browser already maintains the original pitch when playbackRate changes.
 * SoundTouch only applies the desired semitone shift — no speed compensation needed.
 */

// ─── Engine selection ─────────────────────────────────────────────────────────
// Flip this to 'soundtouch' to revert to the original SoundTouchJS processor.
const PITCH_ENGINE = 'rubberband' // 'soundtouch' | 'rubberband'

// ─── State ────────────────────────────────────────────────────────────────────

let video = null
let audioCtx = null
let sourceNode = null
let processorNode = null

let speed = 1.0
let pitchSemitones = 0
let pitchEnabled = false
let audioReady = false

// ─── Audio graph ───────────────────────────────────────────────────────────────

async function setupAudio() {
  if (audioReady) return

  try {
    audioCtx = new AudioContext()
    sourceNode = audioCtx.createMediaElementSource(video)

    const useRubberBand  = PITCH_ENGINE === 'rubberband'
    const processorFile  = useRubberBand ? 'src/audio-processor-rb.js' : 'src/audio-processor.js'
    const processorName  = useRubberBand ? 'rubberband-pitch-processor' : 'pitch-shift-processor'

    const processorUrl = chrome.runtime.getURL(processorFile)
    await audioCtx.audioWorklet.addModule(processorUrl)

    processorNode = new AudioWorkletNode(audioCtx, processorName, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    })

    // For Rubber Band: fetch the WASM binary in the content script (which has
    // chrome API access) and transfer the ArrayBuffer to the worklet.
    // We transfer rather than clone — the worklet receives exclusive ownership,
    // which is more reliable than structured-cloning a WebAssembly.Module.
    // The worklet compiles the module from the buffer itself.
    if (useRubberBand) {
      const wasmUrl = chrome.runtime.getURL('rubberband.wasm')
      const wasmBuffer = await fetch(wasmUrl).then(r => r.arrayBuffer())
      processorNode.port.postMessage({ type: 'wasm-buffer', buffer: wasmBuffer }, [wasmBuffer])
    }

    // Send current state before connecting so the worklet starts correctly
    processorNode.port.postMessage({ type: 'pitch',   value: pitchSemitones })
    processorNode.port.postMessage({ type: 'enabled', value: pitchEnabled })

    // Fixed graph — worklet handles bypass internally
    sourceNode.connect(processorNode)
    processorNode.connect(audioCtx.destination)

    await audioCtx.resume()
    audioReady = true
  } catch {
    audioReady = false
    if (audioCtx) {
      try { audioCtx.close() } catch {}
      audioCtx = null
    }
  }
}

// ─── Control surface ───────────────────────────────────────────────────────────

function setSpeed(rate) {
  speed = Math.max(0.25, Math.min(4.0, rate))
  if (video) video.playbackRate = speed
}

function setPitch(semitones) {
  pitchSemitones = semitones
  processorNode?.port.postMessage({ type: 'pitch', value: semitones })
}

function setEnabled(enabled) {
  pitchEnabled = enabled
  if (audioReady) {
    processorNode?.port.postMessage({ type: 'enabled', value: enabled })
  } else if (enabled && video && !video.paused) {
    setupAudio()
  }
}

// ─── Init ──────────────────────────────────────────────────────────────────────

function waitForVideo() {
  return new Promise((resolve) => {
    const existing = document.querySelector('video')
    if (existing) { resolve(existing); return }

    const obs = new MutationObserver(() => {
      const v = document.querySelector('video')
      if (v) { obs.disconnect(); resolve(v) }
    })
    obs.observe(document.documentElement, { childList: true, subtree: true })
  })
}

async function init() {
  video = await waitForVideo()

  video.addEventListener('play', async () => {
    if (!audioReady) {
      await setupAudio()
    } else {
      audioCtx?.resume()
    }
  })

  // Tell the parent frame we're ready. It may have sent initial pitch/speed state
  // before this script loaded (race condition), so we ask it to resend.
  window.parent?.postMessage({ type: 'PT_READY' }, '*')
}

window.addEventListener('message', (event) => {
  const { data } = event
  if (!data || typeof data !== 'object') return

  switch (data.type) {
    case 'PT_SET_SPEED':   setSpeed(data.rate);              break
    case 'PT_SET_PITCH':   setPitch(data.semitones);         break
    case 'PT_SET_ENABLED': setEnabled(data.enabled);         break
  }
})

init()
