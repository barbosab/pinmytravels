import { describe, expect, it } from 'vitest'
import { feature } from 'topojson-client'
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import topo from './countries.topo.json'
import names from './country-names.json'

const outlines = feature(topo as never, (topo as never as { objects: { countries: never } }).objects.countries) as unknown as FeatureCollection<
  Polygon | MultiPolygon,
  { c: string }
>
const byCode = (code: string) => outlines.features.find((f) => f.properties.c === code)

function extent(code: string) {
  const g = byCode(code)!.geometry
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  const pts = polys.flatMap((p) => p[0]!)
  const lons = pts.map((p) => p[0]!)
  const lats = pts.map((p) => p[1]!)
  return { west: Math.min(...lons), east: Math.max(...lons), south: Math.min(...lats), north: Math.max(...lats) }
}

describe('country outlines', () => {
  it('uses known codes', () => {
    // A code can appear twice when Natural Earth draws a territory without a
    // code of its own separately (Ashmore and Cartier Islands, Australia).
    const codes = outlines.features.map((f) => f.properties.c).filter(Boolean)
    for (const c of codes) expect(Object.hasOwn(names, c)).toBe(true)
  })

  it('keeps overseas territories out of the countries that govern them', () => {
    // A trip to Paris must not color French Guiana, and so on.
    const fr = extent('FR')
    expect(fr.west).toBeGreaterThan(-6)
    expect(fr.south).toBeGreaterThan(41)
    expect(extent('NO').north).toBeLessThan(72)
    expect(extent('NL').west).toBeGreaterThan(3)
    expect(extent('NZ').north).toBeLessThan(-28)
    for (const code of ['GF', 'GP', 'MQ', 'RE', 'YT', 'SJ', 'BQ', 'TK']) expect(byCode(code)).toBeDefined()
  })
})
