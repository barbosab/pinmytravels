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
