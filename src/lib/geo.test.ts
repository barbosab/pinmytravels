import { describe, expect, it } from 'vitest'
import { unwrapRing } from './geo'

describe('unwrapRing', () => {
  it('leaves ordinary rings alone', () => {
    const ring = [[0, 0], [10, 0], [10, 10], [0, 0]]
    expect(unwrapRing(ring)).toBe(ring)
  })

  it('makes a ring across 180° continuous', () => {
    expect(unwrapRing([[179, -16], [-179, -16], [-179, -17], [179, -16]])).toEqual([
      [179, -16],
      [181, -16],
      [181, -17],
      [179, -16],
    ])
  })
})
