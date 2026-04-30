import { parseKey } from './keyParser.js'

/**
 * Calculate the shortest chromatic interval from one key string to another.
 * Returns a value in the range -6 to +6 (preferring positive on a tritone).
 * Returns null if either key is unrecognisable.
 * @param {string} fromKey - Original audio key, e.g. "G"
 * @param {string} toKey   - Target key, e.g. "A"
 * @returns {number|null}
 */
export function calculateSemitones(fromKey, toKey) {
  const from = parseKey(fromKey)
  const to = parseKey(toKey)
  if (from === null || to === null) return null

  let interval = to - from
  // Wrap into -6..+6 range (shortest path around the clock)
  if (interval > 6) interval -= 12
  if (interval < -6) interval += 12
  return interval
}
