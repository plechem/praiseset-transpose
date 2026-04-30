import { MediaAdapter } from './MediaAdapter.js'

/**
 * YouTube embed adapter — parent frame side.
 *
 * Speed + pitch commands are forwarded via postMessage to content-youtube.js
 * which is injected into the YouTube iframe by the extension manifest.
 *
 * No YouTube IFrame API needed: content-youtube.js controls video.playbackRate
 * directly and applies SoundTouchJS pitch processing on the audio stream.
 *
 * The YouTube embed in song-overview.asp uses youtube.com/embed URLs without
 * enablejsapi=1, so the IFrame API postMessage command protocol is unavailable.
 * The content-script injection approach is the correct solution here.
 */
export class YouTubeAdapter extends MediaAdapter {
  constructor(container) {
    super(container)
    this._iframe = this._findIframe()
    this._speed = 1.0
    this._pitch = 0
    this._enabled = false
  }

  _findIframe() {
    return (
      document.querySelector('iframe[src*="youtube.com/embed"]') ||
      document.querySelector('iframe[src*="youtube-nocookie.com/embed"]') ||
      null
    )
  }

  _send(message) {
    this._iframe?.contentWindow?.postMessage(message, '*')
  }

  setSpeed(rate) {
    this._speed = rate
    this._send({ type: 'PT_SET_SPEED', rate })
  }

  setPitch(semitones) {
    this._pitch = semitones
    // Always send the latest pitch so content-youtube.js can compensate correctly
    // when speed != 1 even while pitch toggle is off
    this._send({ type: 'PT_SET_PITCH', semitones })
  }

  setEnabled(enabled) {
    this._enabled = enabled
    this._send({ type: 'PT_SET_ENABLED', enabled })
  }

  sendCurrentState() {
    this._send({ type: 'PT_SET_SPEED',   rate: this._speed })
    this._send({ type: 'PT_SET_PITCH',   semitones: this._pitch })
    this._send({ type: 'PT_SET_ENABLED', enabled: this._enabled })
  }

  reset() {
    this._speed = 1.0
    this._pitch = 0
    this._enabled = false
    this._send({ type: 'PT_SET_SPEED', rate: 1.0 })
    this._send({ type: 'PT_SET_PITCH', semitones: 0 })
    this._send({ type: 'PT_SET_ENABLED', enabled: false })
  }

  destroy() {
    this.reset()
  }
}
