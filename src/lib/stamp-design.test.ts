import { describe, expect, it } from 'vitest'
import { INKS, stampDesign } from './stamp-design'

describe('stampDesign', () => {
  it('always gives the same stamp for the same seed', () => {
    expect(stampDesign(12345)).toEqual(stampDesign(12345))
    expect(stampDesign(12345)).not.toEqual(stampDesign(12346))
  })

  it('stays within its ranges and varies across seeds', () => {
    const designs = Array.from({ length: 500 }, (_, i) => stampDesign(i * 2654435761))
    for (const d of designs) {
      expect(Math.abs(d.rotate)).toBeLessThanOrEqual(14)
      expect(Math.abs(d.dx)).toBeLessThanOrEqual(0.08)
      expect(Math.abs(d.dy)).toBeLessThanOrEqual(0.08)
      expect(INKS).toContain(d.ink)
    }
    expect(new Set(designs.map((d) => d.shape)).size).toBe(4)
    expect(new Set(designs.map((d) => d.ink)).size).toBe(INKS.length)
  })
})
