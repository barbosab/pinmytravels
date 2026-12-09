import type { FeatureCollection, Geometry, Position } from 'geojson'

/**
 * Countries that cross the 180° meridian (Russia's far east, Fiji) jump from
 * +179° to -179° within a ring. A flat map draws that jump as a line across
 * the whole world. Shifting the ring's western longitudes by 360° keeps it
 * continuous; the part past 180° falls just off the edge of the map.
 */
export function unwrapRing(ring: Position[]): Position[] {
  let crosses = false
  for (let i = 1; i < ring.length; i++) {
    if (Math.abs(ring[i]![0]! - ring[i - 1]![0]!) > 180) {
      crosses = true
      break
    }
  }
  if (!crosses) return ring
  return ring.map(([lon, lat, ...rest]) => [lon! < 0 ? lon! + 360 : lon!, lat!, ...rest])
}

function unwrapGeometry(g: Geometry): Geometry {
  if (g.type === 'Polygon') return { ...g, coordinates: g.coordinates.map(unwrapRing) }
  if (g.type === 'MultiPolygon') {
    return { ...g, coordinates: g.coordinates.map((poly) => poly.map(unwrapRing)) }
  }
  return g
}

export function unwrapAntimeridian<T extends FeatureCollection>(fc: T): T {
  return {
    ...fc,
    features: fc.features.map((f) => (f.geometry ? { ...f, geometry: unwrapGeometry(f.geometry) } : f)),
  }
}

/** [[west, south], [east, north]], in degrees. */
export type Bounds = [[number, number], [number, number]]

/** Twice the signed area of a ring, in square degrees: enough to compare sizes. */
function ringArea(ring: Position[]): number {
  let sum = 0
  for (let i = 1; i < ring.length; i++) {
    sum += ring[i - 1]![0]! * ring[i]![1]! - ring[i]![0]! * ring[i - 1]![1]!
  }
  return Math.abs(sum)
}

interface Box {
  west: number
  south: number
  east: number
  north: number
}

function boxOf(ring: Position[]): Box {
  const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity }
  for (const [lon, lat] of ring) extend(box, lon!, lat!)
  return box
}

function extend(box: Box, lon: number, lat: number) {
  box.west = Math.min(box.west, lon)
  box.east = Math.max(box.east, lon)
  box.south = Math.min(box.south, lat)
  box.north = Math.max(box.north, lat)
}

/** How far apart two boxes are, in degrees; 0 when they touch or overlap. */
function gap(a: Box, b: Box): number {
  const dx = Math.max(0, a.west - b.east, b.west - a.east)
  const dy = Math.max(0, a.south - b.north, b.south - a.north)
  return Math.hypot(dx, dy)
}

/**
 * Where to zoom for a country: its largest outline plus the outlines close to
 * it (Hokkaido and Kyushu with Honshu, Corsica with France), leaving out
 * far-off islands and territories (Hawaii, Okinawa, the Canaries) so they
 * don't zoom the map out to half the world. Widened to take in the given
 * points, the places pinned there, wherever they are. Without an outline
 * (countries too small to draw), just the points.
 */
export function countryBounds(
  outlines: FeatureCollection,
  code: string,
  points: [number, number][] = [],
): Bounds | null {
  const parts: { box: Box; area: number }[] = []
  for (const f of outlines.features) {
    if ((f.properties as { c?: string } | null)?.c !== code || !f.geometry) continue
    const g = f.geometry
    const polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []
    for (const poly of polygons) if (poly[0]) parts.push({ box: boxOf(poly[0]), area: ringArea(poly[0]) })
  }

  const box: Box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity }
  if (parts.length) {
    parts.sort((a, b) => b.area - a.area)
    const main = parts.shift()!.box
    Object.assign(box, main)
    // "Close" scales with the country: a tenth of its main outline's size, at least 2°.
    const near = Math.max(2, 0.1 * Math.max(main.east - main.west, main.north - main.south))
    for (let grew = true; grew; ) {
      grew = false
      for (let i = parts.length - 1; i >= 0; i--) {
        const part = parts[i]!.box
        if (gap(box, part) > near) continue
        extend(box, part.west, part.south)
        extend(box, part.east, part.north)
        parts.splice(i, 1)
        grew = true
      }
    }
  }
  // An outline past 180° (Russia's far east, unwrapped): put points on the same side.
  const shift = box.east > 180
  for (const [lon, lat] of points) extend(box, shift && lon < 0 ? lon + 360 : lon, lat)

  return Number.isFinite(box.west)
    ? [
        [box.west, box.south],
        [box.east, box.north],
      ]
    : null
}
