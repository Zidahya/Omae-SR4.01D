import { describe, expect, it } from 'vitest'
import {
  calculateTotalWoundModifier,
  calculateTrackWoundModifier,
  formatWoundModifier,
} from './vitals'

describe('Wundmodifikator-Berechnung', () => {
  it('liefert 0 für 0 bis 2 Schadenskästchen ohne -0', () => {
    expect(Object.is(calculateTrackWoundModifier(0), 0)).toBe(true)
    expect(Object.is(calculateTrackWoundModifier(1), 0)).toBe(true)
    expect(Object.is(calculateTrackWoundModifier(2), 0)).toBe(true)
  })

  it('berechnet -1 pro 3 volle Schadenskästchen', () => {
    expect(calculateTrackWoundModifier(3)).toBe(-1)
    expect(calculateTrackWoundModifier(5)).toBe(-1)
    expect(calculateTrackWoundModifier(6)).toBe(-2)
    expect(calculateTrackWoundModifier(9)).toBe(-3)
    expect(calculateTrackWoundModifier(10)).toBe(-3)
  })

  it('addiert körperliche und geistige Modifikatoren sauber', () => {
    expect(Object.is(calculateTotalWoundModifier(2, 2), 0)).toBe(true)
    expect(calculateTotalWoundModifier(3, 3)).toBe(-2)
    expect(calculateTotalWoundModifier(6, 4)).toBe(-3)
    expect(formatWoundModifier(0)).toBe('0')
    expect(formatWoundModifier(-3)).toBe('-3')
  })
})
