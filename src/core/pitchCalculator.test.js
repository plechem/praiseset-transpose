import { describe, it, expect } from 'vitest'
import { calculateSemitones } from './pitchCalculator.js'

describe('calculateSemitones', () => {
  describe('same key → 0', () => {
    it.each(['C', 'G', 'F#', 'Bb'])('returns 0 when from and to are %s', (key) => {
      expect(calculateSemitones(key, key)).toBe(0)
    })
  })

  describe('simple upward intervals', () => {
    it('C → D is +2', () => expect(calculateSemitones('C', 'D')).toBe(2))
    it('G → A is +2', () => expect(calculateSemitones('G', 'A')).toBe(2))
    it('G → A# is +3', () => expect(calculateSemitones('G', 'A#')).toBe(3))
    it('C → E is +4',  () => expect(calculateSemitones('C', 'E')).toBe(4))
    it('G → C is +5',  () => expect(calculateSemitones('G', 'C')).toBe(5))
  })

  describe('simple downward intervals', () => {
    it('A → G is -2', () => expect(calculateSemitones('A', 'G')).toBe(-2))
    it('C → B is -1', () => expect(calculateSemitones('C', 'B')).toBe(-1))
    it('C → A is -3', () => expect(calculateSemitones('C', 'A')).toBe(-3))
    it('D → A is -5', () => expect(calculateSemitones('D', 'A')).toBe(-5))
  })

  describe('shortest path (wrapping)', () => {
    it('C → G is -5, not +7 (shortest down)', () => expect(calculateSemitones('C', 'G')).toBe(-5))
    it('A → D is +5, not -7 (shortest path up)', () => expect(calculateSemitones('A', 'D')).toBe(5))
    it('G → D is -5, not +7', () => expect(calculateSemitones('G', 'D')).toBe(-5))
  })

  describe('tritone (±6) — prefers positive', () => {
    it('C → F# is +6', () => expect(calculateSemitones('C', 'F#')).toBe(6))
    it('C → Gb is +6 (enharmonic tritone)', () => expect(calculateSemitones('C', 'Gb')).toBe(6))
  })

  describe('enharmonic equivalents treated as equal', () => {
    it('F# → Gb is 0', () => expect(calculateSemitones('F#', 'Gb')).toBe(0))
    it('Bb → A# is 0', () => expect(calculateSemitones('Bb', 'A#')).toBe(0))
    it('G → Ab is +1', () => expect(calculateSemitones('G', 'Ab')).toBe(1))
    it('G → Eb is -4, not +8 (G=7, Eb=3)', () => expect(calculateSemitones('G', 'Eb')).toBe(-4))
  })

  describe('real worship-music key changes', () => {
    it('G → A (+2, capo or transpose up)', () => expect(calculateSemitones('G', 'A')).toBe(2))
    it('E → D (-2, lower for voice)', () => expect(calculateSemitones('E', 'D')).toBe(-2))
    it('Bb → G (-3)', () => expect(calculateSemitones('Bb', 'G')).toBe(-3))
    it('D → F (+3)', () => expect(calculateSemitones('D', 'F')).toBe(3))
  })

  describe('invalid input', () => {
    it('returns null when fromKey is invalid', () => expect(calculateSemitones('X', 'G')).toBeNull())
    it('returns null when toKey is invalid', () => expect(calculateSemitones('G', null)).toBeNull())
    it('returns null when both are invalid', () => expect(calculateSemitones('', undefined)).toBeNull())
  })
})
