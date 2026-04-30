/**
 * AudioWorklet processor for pitch-shifting via Rubber Band Library (WASM).
 *
 * Drop-in replacement for audio-processor.js (SoundTouchJS), activated when
 * PITCH_ENGINE = 'rubberband' in content-youtube.js.
 *
 * Key improvement: OptionFormantPreserved keeps the vocal formant envelope intact
 * while shifting pitch. Without this, voices sound "chipmunk-like" when shifted up
 * and artificially boomy when shifted down. Rubber Band corrects for this automatically.
 *
 * WASM loading strategy: the AudioWorkletGlobalScope cannot call fetch(), so the
 * content script (content-youtube.js) compiles rubberband.wasm into a WebAssembly.Module
 * and sends it here via port message { type: 'wasm-module', module }. Processing falls
 * back to passthrough bypass until the module arrives and initialises.
 *
 * Memory: input/output WASM heap buffers are allocated once on init and reused every
 * process() call to avoid allocating inside the audio thread.
 *
 * Same message interface as audio-processor.js:
 *   { type: 'pitch',   value: <semitones> }
 *   { type: 'enabled', value: <boolean>   }
 * Plus one new message type:
 *   { type: 'wasm-module', module: <WebAssembly.Module> }
 *
 * Engine choice: R3 (OptionEngineFiner) gives the best formant preservation for voice.
 * If startup latency proves objectionable in testing, switch to OptionEngineFaster (0)
 * which is faster and has shorter pipeline latency but slightly lower quality.
 *
 * License note: rubberband-wasm is GPL-2.0. For Chrome Web Store publication, a
 * commercial licence from Rubber Band Audio will be required unless the extension
 * is also released under GPL. Evaluate this before committing to this engine.
 */

import { RubberBandInterface, RubberBandOption } from 'rubberband-wasm'

const BLOCK_SIZE = 128
const CHANNELS = 2

const RB_OPTIONS =
  RubberBandOption.RubberBandOptionProcessRealTime |
  RubberBandOption.RubberBandOptionEngineFiner |
  RubberBandOption.RubberBandOptionFormantPreserved

class RubberBandPitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this._rb      = null   // RubberBandInterface instance
    this._state   = null   // RubberBandState (opaque integer)
    this._enabled = false
    this._semitones = 0
    this._ready   = false  // true once WASM is initialised and buffers allocated

    // Pre-allocated WASM heap pointers (set in _initRubberBand, reused per-frame)
    this._inPtrs  = null   // pointer to array of [inL ptr, inR ptr]
    this._outPtrs = null   // pointer to array of [outL ptr, outR ptr]
    this._inL     = null   // pointer to left-channel input float32 block
    this._inR     = null   // pointer to right-channel input float32 block
    this._outL    = null   // pointer to left-channel output float32 block
    this._outR    = null   // pointer to right-channel output float32 block

    this.port.onmessage = ({ data }) => {
      switch (data.type) {
        case 'wasm-buffer': this._initRubberBand(data.buffer); break
        case 'pitch':       this._setSemitones(data.value);    break
        case 'enabled':     this._setEnabled(data.value);      break
      }
    }
  }

  async _initRubberBand(buffer) {
    try {
      // Compile inside the worklet from the transferred ArrayBuffer.
      // Sending a pre-compiled WebAssembly.Module via AudioWorklet port is
      // unreliable in Chrome — the structured-clone silently produces null.
      const module = await WebAssembly.compile(buffer)
      this._rb = await RubberBandInterface.initialize(module)

      this._state = this._rb.rubberband_new(
        sampleRate, CHANNELS, RB_OPTIONS, 1.0, 1.0
      )
      this._rb.rubberband_set_max_process_size(this._state, BLOCK_SIZE)

      // Apply any pitch value that arrived before the WASM was ready
      this._rb.rubberband_set_pitch_scale(
        this._state, Math.pow(2, this._semitones / 12)
      )

      // Allocate persistent float32 buffers in WASM heap (BLOCK_SIZE × 4 bytes each)
      this._inL  = this._rb.malloc(BLOCK_SIZE * 4)
      this._inR  = this._rb.malloc(BLOCK_SIZE * 4)
      this._outL = this._rb.malloc(BLOCK_SIZE * 4)
      this._outR = this._rb.malloc(BLOCK_SIZE * 4)

      // Allocate and populate channel-pointer arrays (CHANNELS × 4 bytes each)
      this._inPtrs = this._rb.malloc(CHANNELS * 4)
      this._rb.memWritePtr(this._inPtrs,     this._inL)
      this._rb.memWritePtr(this._inPtrs + 4, this._inR)

      this._outPtrs = this._rb.malloc(CHANNELS * 4)
      this._rb.memWritePtr(this._outPtrs,     this._outL)
      this._rb.memWritePtr(this._outPtrs + 4, this._outR)

      this._ready = true
    } catch (e) {
      console.error('[PT] RubberBand init failed:', e)
      this._ready = false
    }
  }

  _setSemitones(semitones) {
    this._semitones = semitones
    if (this._ready) {
      this._rb.rubberband_set_pitch_scale(this._state, Math.pow(2, semitones / 12))
    }
  }

  _setEnabled(enabled) {
    this._enabled = enabled
  }

  process(inputs, outputs) {
    const inp = inputs[0]
    const out = outputs[0]
    if (!inp?.length || !out?.length) return true

    const n = out[0].length  // always 128

    if (this._enabled && this._ready) {
      // Write input channels into WASM heap
      this._rb.memWrite(this._inL, inp[0])
      this._rb.memWrite(this._inR, inp[1] || inp[0])

      // Process block (final=0 — continuous stream)
      this._rb.rubberband_process(this._state, this._inPtrs, n, 0)

      // Retrieve when pipeline has filled (returns 0 during startup latency)
      if (this._rb.rubberband_available(this._state) >= n) {
        this._rb.rubberband_retrieve(this._state, this._outPtrs, n)
        out[0].set(this._rb.memReadF32(this._outL, n))
        if (out[1]) out[1].set(this._rb.memReadF32(this._outR, n))
      }
      // else: Chrome's pre-zeroed output buffers produce silence during pipeline fill
    } else {
      // Passthrough bypass (disabled, or WASM not yet ready)
      for (let ch = 0; ch < out.length; ch++) {
        out[ch].set(inp[ch] || inp[0])
      }
    }

    return true
  }
}

registerProcessor('rubberband-pitch-processor', RubberBandPitchProcessor)
