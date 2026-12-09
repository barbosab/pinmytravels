import { describe, expect, it } from 'vitest'
import { feature } from 'topojson-client'
import type { FeatureCollection } from 'geojson'
import topo from '../data/countries.topo.json'
import { countryBounds, unwrapAntimeridian, unwrapRing } from './geo'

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

describe('countryBounds', () => {
  const outlines = unwrapAntimeridian(
    feature(topo as never, (topo as never as { objects: { countries: never } }).objects.countries) as unknown as FeatureCollection,
  )

  it('zooms to the mainland, not far-off islands', () => {
    const [[west, south], [east, north]] = countryBounds(outlines, 'US')!
    // The lower 48: not Alaska or Hawaii.
    expect(west).toBeGreaterThan(-126)
    expect(east).toBeLessThan(-66)
    expect(south).toBeGreaterThan(24)
    expect(north).toBeLessThan(50)
  })

  it('takes in islands close to the mainland', () => {
    const [[west, south], [east, north]] = countryBounds(outlines, 'JP')!
    // Kyushu to Hokkaido (and the Ryukyu chain, island by island).
    expect(west).toBeLessThan(130)
    expect(north).toBeGreaterThan(45)
    expect(east).toBeGreaterThan(145)
    expect(south).toBeGreaterThan(23)
    // Corsica with France; the Canaries apart from Spain.
    expect(countryBounds(outlines, 'FR')![1][0]).toBeGreaterThan(9.4)
    expect(countryBounds(outlines, 'ES')![0][1]).toBeGreaterThan(35)
  })

  it('widens to take in places pinned elsewhere in the country', () => {
    const honolulu: [number, number] = [-157.86, 21.31]
    const [[west, south]] = countryBounds(outlines, 'US', [honolulu])!
    expect(west).toBe(-157.86)
    expect(south).toBe(21.31)
  })

  it('keeps points on the same side as an outline past 180°', () => {
    // A pin in Chukotka, east of 180°: without the shift, the view would span the world.
    const [[west], [east]] = countryBounds(outlines, 'RU', [[-168, 66]])!
    expect(east).toBe(192)
    expect(west).toBeGreaterThan(19)
  })

  it('falls back to the points for countries too small to outline', () => {
    expect(countryBounds(outlines, 'GI', [[-5.353, 36.145]])).toEqual([
      [-5.353, 36.145],
      [-5.353, 36.145],
    ])
    expect(countryBounds(outlines, 'GI')).toBeNull()
  })
})
