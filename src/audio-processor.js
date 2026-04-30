/**
 * AudioWorklet processor for pitch-shifting via SoundTouchJS.
 * Runs in the AudioWorkletGlobalScope (dedicated audio thread).
 * Loaded by content-youtube.js via audioCtx.audioWorklet.addModule().
 *
 * Communication: receives postMessage from the AudioWorkletNode's port:
 *   { type: 'pitch',   value: <semitones> }
 *   { type: 'enabled', value: <boolean>   }
 *
 * When disabled, audio passes through unchanged (bypass).
 * When enabled, SoundTouch applies the requested pitch shift.
 *
 * SoundTouch's pull model is bridged via LiveAudioSource:
 *   process() pushes 128-frame chunks into the queue,
 *   SimpleFilter.extract() pulls them out for SoundTouch to process.
 * There is a short startup silence (~4–8 frames, <2ms) while SoundTouch's
 * internal pipeline fills on first enable. This is negligible.
 */

import { SoundTouch, SimpleFilter } from 'soundtouchjs'

class LiveAudioSource {
  constructor() {
    this._queue = []
  }

  push(channels, frameCount) {
    const L = channels[0]
    const R = channels[1] || channels[0]
    for (let i = 0; i < frameCount; i++) {
      this._queue.push(L[i], R[i])
    }
  }

  extract(target, numFrames) {
    const needed = numFrames * 2
    if (this._queue.length < needed) return 0
    for (let i = 0; i < needed; i++) target[i] = this._queue[i]
    this._queue.splice(0, needed)
    return numFrames
  }
}

class PitchShiftProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this._enabled = false
    this._st = new SoundTouch()
    this._src = new LiveAudioSource()
    this._filter = new SimpleFilter(this._src, this._st)
    this._buf = null

    this.port.onmessage = ({ data }) => {
      if (data.type === 'pitch')   this._st.pitchSemitones = data.value
      if (data.type === 'enabled') this._enabled = data.value
    }
  }

  process(inputs, outputs) {
    const inp = inputs[0]
    const out = outputs[0]
    if (!inp?.length || !out?.length) return true

    const n = out[0].length

    if (this._enabled) {
      this._src.push(inp, n)

      const needed = n * 2
      if (!this._buf || this._buf.length < needed) this._buf = new Float32Array(needed)

      if (this._filter.extract(this._buf, n) > 0) {
        for (let i = 0; i < n; i++) {
          out[0][i] = this._buf[i * 2]
          if (out[1]) out[1][i] = this._buf[i * 2 + 1]
        }
      }
      // If extract returns 0 (pipeline warming up), Chrome's pre-zeroed output
      // buffers produce silence automatically — no action needed.
    } else {
      for (let ch = 0; ch < out.length; ch++) {
        const src = inp[ch] || inp[0]
        if (src) out[ch].set(src)
      }
    }

    return true
  }
}

registerProcessor('pitch-shift-processor', PitchShiftProcessor)
