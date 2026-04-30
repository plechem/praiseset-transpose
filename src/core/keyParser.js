// Canonical chromatic scale — sharps as primary representation
const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

// Enharmonic equivalents → canonical sharp form
const ENHARMONIC = {
  'Db': 'C#', 'Eb': 'D#', 'Fb': 'E', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#', 'Cb': 'B',
  'D♭': 'C#', 'E♭': 'D#', 'G♭': 'F#', 'A♭': 'G#', 'B♭': 'A#',
}

/**
 * Parse a key string into a canonical semitone index (0=C … 11=B).
 * Returns null if the input is missing or unrecognised.
 * @param {string|null|undefined} key
 * @returns {number|null}
 */
export function parseKey(key) {
  if (!key || typeof key !== 'string') return null
  const trimmed = key.trim()
  const canonical = ENHARMONIC[trimmed] ?? trimmed
  const index = CHROMATIC.indexOf(canonical)
  return index === -1 ? null : index
}

/**
 * Return the canonical display name for a semitone index.
 * @param {number} index - 0–11
 * @returns {string}
 */
export function keyName(index) {
  return CHROMATIC[((index % 12) + 12) % 12]
}
