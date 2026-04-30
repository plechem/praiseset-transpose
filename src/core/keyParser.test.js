import { describe, it, expect } from 'vitest'
import { parseKey, keyName } from './keyParser.js'

describe('parseKey', () => {
  describe('natural notes', () => {
    it.each([
      ['C', 0], ['D', 2], ['E', 4], ['F', 5],
      ['G', 7], ['A', 9], ['B', 11],
    ])('parses %s as semitone %i', (key, expected) => {
      expect(parseKey(key)).toBe(expected)
    })
  })

  describe('sharps', () => {
    it.each([
      ['C#', 1], ['D#', 3], ['F#', 6], ['G#', 8], ['A#', 10],
    ])('parses %s as semitone %i', (key, expected) => {
      expect(parseKey(key)).toBe(expected)
    })
  })

  describe('flats (enharmonic equivalents)', () => {
    it.each([
      ['Db', 1],  // = C#
      ['Eb', 3],  // = D#
      ['Fb', 4],  // = E
      ['Gb', 6],  // = F#
      ['Ab', 8],  // = G#
      ['Bb', 10], // = A#
      ['Cb', 11], // = B
    ])('parses %s correctly', (key, expected) => {
      expect(parseKey(key)).toBe(expected)
    })
  })

  describe('unicode flat symbol', () => {
    it.each([
      ['B♭', 10], ['E♭', 3], ['A♭', 8], ['D♭', 1], ['G♭', 6],
    ])('parses %s correctly', (key, expected) => {
      expect(parseKey(key)).toBe(expected)
    })
  })

  describe('whitespace tolerance', () => {
    it('trims leading/trailing spaces', () => {
      expect(parseKey('  G  ')).toBe(7)
      expect(parseKey(' Bb ')).toBe(10)
    })
  })

  describe('invalid / missing input', () => {
    it('returns null for null', () => expect(parseKey(null)).toBeNull())
    it('returns null for undefined', () => expect(parseKey(undefined)).toBeNull())
    it('returns null for empty string', () => expect(parseKey('')).toBeNull())
    it('returns null for unrecognised string', () => expect(parseKey('H')).toBeNull())
    it('returns null for non-string', () => expect(parseKey(42)).toBeNull())
    it('returns null for lowercase', () => expect(parseKey('g')).toBeNull())
  })
})

describe('keyName', () => {
  it('returns the correct name for each index', () => {
    expect(keyName(0)).toBe('C')
    expect(keyName(6)).toBe('F#')
    expect(keyName(11)).toBe('B')
  })

  it('wraps negative indices', () => {
    expect(keyName(-1)).toBe('B')
    expect(keyName(-12)).toBe('C')
  })

  it('wraps indices above 11', () => {
    expect(keyName(12)).toBe('C')
    expect(keyName(13)).toBe('C#')
  })
})
