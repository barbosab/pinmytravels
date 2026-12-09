/**
 * The world map: country outlines bundled with the app (src/data), filled by
 * status, with city pins. No map tiles, fonts or other requests to anyone
 * else. MapLibre needs WebGL, so it loads in the browser only.
 */
import { useEffect, useRef, useState } from 'react'
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, Popup } from 'maplibre-gl'
import type { FeatureCollection, Point } from 'geojson'
import countriesUrl from '../data/countries.topo.json?url'
// MapLibre 6 runs its worker from a separate file; ship it as an asset and say where it is.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import countryPoints from '../data/country-points.json'
import { countryName } from '../lib/countries'
import { unwrapAntimeridian } from '../lib/geo'
import { STATUS_COLOR, type CountryStatus, type Pin, type PinKind } from '../lib/map-summary'

const LAND = '#f4ecd8'
const SEA = '#cfe3e6'
const BORDER = '#b9ad94'
const INK = '#1f2a44'
const PIN_COLOR: Record<PinKind, string> = { visited: INK, upcoming: '#9a6213', wish: '#c2493d' }

interface Props {
  statuses: Record<string, CountryStatus>
  pins: Pin[]
  selected: string | null
  onSelect: (code: string | null) => void
}

function fillColor(statuses: Record<string, CountryStatus>): ExpressionSpecification | string {
  const groups: Record<CountryStatus, string[]> = { home: [], visited: [], upcoming: [], wish: [] }
  for (const [code, status] of Object.entries(statuses)) groups[status].push(code)
  const args: unknown[] = []
  for (const status of ['home', 'visited', 'upcoming', 'wish'] as const) {
    if (groups[status].length) args.push(groups[status], STATUS_COLOR[status])
  }
  return args.length ? (['match', ['get', 'c'], ...args, LAND] as unknown as ExpressionSpecification) : LAND
}

function smallCountries(statuses: Record<string, CountryStatus>): FeatureCollection<Point> {
  const points = countryPoints as unknown as Record<string, [number, number]>
  return {
    type: 'FeatureCollection',
    features: Object.keys(points)
      .filter((c) => statuses[c])
      .map((c) => ({
        type: 'Feature',
        properties: { c, color: STATUS_COLOR[statuses[c]!] },
        geometry: { type: 'Point', coordinates: points[c]! },
      })),
  }
}

function pinFeatures(pins: Pin[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: pins.map((p) => ({
      type: 'Feature',
      properties: { name: p.name, c: p.countryCode, color: PIN_COLOR[p.kind] },
      geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
    })),
  }
}

export function TravelMap({ statuses, pins, selected, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let map: MapLibreMap | undefined
    let popup: Popup | undefined

    ;(async () => {
      const [maplibregl, { feature }, topo] = await Promise.all([
        import('maplibre-gl'),
        import('topojson-client'),
        fetch(countriesUrl).then((r) => r.json()),
      ])
      if (cancelled || !container.current) return
      maplibregl.setWorkerUrl(maplibreWorkerUrl)
      const outlines = unwrapAntimeridian(feature(topo, topo.objects.countries) as unknown as FeatureCollection)

      const m = new maplibregl.Map({
        container: container.current,
        style: {
          version: 8,
          sources: {
            countries: { type: 'geojson', data: outlines, attribution: 'Outlines: Natural Earth' },
            small: { type: 'geojson', data: smallCountries({}) },
            pins: { type: 'geojson', data: pinFeatures([]) },
          },
          layers: [
            { id: 'sea', type: 'background', paint: { 'background-color': SEA } },
            { id: 'country-fill', type: 'fill', source: 'countries', paint: { 'fill-color': LAND } },
            {
              id: 'country-hover',
              type: 'line',
              source: 'countries',
              filter: ['==', ['get', 'c'], '-'],
              paint: { 'line-color': '#55607a', 'line-width': 1.5 },
            },
            {
              id: 'country-border',
              type: 'line',
              source: 'countries',
              paint: { 'line-color': BORDER, 'line-width': 0.6 },
            },
            {
              id: 'country-selected',
              type: 'line',
              source: 'countries',
              filter: ['==', ['get', 'c'], '-'],
              paint: { 'line-color': INK, 'line-width': 2.2 },
            },
            {
              id: 'small-countries',
              type: 'circle',
              source: 'small',
              paint: {
                'circle-radius': 5,
                'circle-color': ['get', 'color'],
                'circle-stroke-color': BORDER,
                'circle-stroke-width': 1,
              },
            },
            {
              id: 'pins',
              type: 'circle',
              source: 'pins',
              paint: {
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.5, 6, 6],
                'circle-color': ['get', 'color'],
                'circle-stroke-color': '#ffffff',
                'circle-stroke-width': 1.5,
              },
            },
          ],
        },
        center: [12, 28],
        zoom: 0.9,
        minZoom: 0.5,
        maxZoom: 8,
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: true },
        // The map sits in a scrolling page: zoom with Ctrl/Cmd + scroll (two
        // fingers on touch screens), so scrolling past it doesn't zoom it.
        cooperativeGestures: true,
      })
      map = m
      m.touchZoomRotate.disableRotation()
      m.keyboard.disableRotation()
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
      popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 })

      m.on('mousemove', 'country-fill', (e) => {
        const code = (e.features?.[0]?.properties?.c as string) || '-'
        m.setFilter('country-hover', ['==', ['get', 'c'], code])
        m.getCanvas().style.cursor = code === '-' ? '' : 'pointer'
      })
      m.on('mouseleave', 'country-fill', () => {
        m.setFilter('country-hover', ['==', ['get', 'c'], '-'])
        m.getCanvas().style.cursor = ''
      })
      m.on('click', (e) => {
        const hit = m.queryRenderedFeatures(e.point, { layers: ['pins', 'small-countries', 'country-fill'] })
        const code = (hit[0]?.properties?.c as string) || null
        onSelectRef.current(code)
      })
      for (const layer of ['pins', 'small-countries'] as const) {
        m.on('mouseenter', layer, (e) => {
          const f = e.features?.[0]
          if (!f || f.geometry.type !== 'Point') return
          const p = f.properties as { name?: string; c: string }
          m.getCanvas().style.cursor = 'pointer'
          // setText, never HTML: names are data.
          popup!
            .setLngLat(f.geometry.coordinates as [number, number])
            .setText(p.name ? `${p.name}, ${countryName(p.c)}` : countryName(p.c))
            .addTo(m)
        })
        m.on('mouseleave', layer, () => {
          m.getCanvas().style.cursor = ''
          popup!.remove()
        })
      }
      m.on('load', () => {
        if (!cancelled) {
          mapRef.current = m
          setReady(true)
        }
      })
    })().catch(() => {
      if (!cancelled) setFailed(true)
    })

    return () => {
      cancelled = true
      popup?.remove()
      map?.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    map.setPaintProperty('country-fill', 'fill-color', fillColor(statuses))
    ;(map.getSource('small') as GeoJSONSource).setData(smallCountries(statuses))
    ;(map.getSource('pins') as GeoJSONSource).setData(pinFeatures(pins))
  }, [ready, statuses, pins])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    map.setFilter('country-selected', ['==', ['get', 'c'], selected ?? '-'])
  }, [ready, selected])

  return (
    <div className="relative h-[420px] overflow-hidden rounded-2xl border-2 border-ink/15 bg-[#cfe3e6] md:h-[480px]">
      {/* MapLibre's stylesheet makes this element position: relative, so size it
          directly rather than with absolute positioning. */}
      <div ref={container} className="h-full w-full" aria-label="World map of your travels" role="img" />
      {!ready && !failed && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-ink-soft">Unfolding the map…</p>
      )}
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-ink-soft">
          The map couldn't load in this browser. Your trips and wish list are below.
        </p>
      )}
    </div>
  )
}
