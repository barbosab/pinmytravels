/**
 * The world map: country outlines bundled with the app (src/data), filled by
 * status, with city pins. No map tiles, fonts or other requests to anyone
 * else. MapLibre needs WebGL, so it loads in the browser only.
 */
import { useEffect, useRef, useState } from 'react'
import type { ExpressionSpecification, GeoJSONSource, IControl, Map as MapLibreMap, Popup } from 'maplibre-gl'
import type { FeatureCollection, Point } from 'geojson'
import countriesUrl from '../data/countries.topo.json?url'
// MapLibre 6 runs its worker from a separate file; ship it as an asset and say where it is.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import countryPoints from '../data/country-points.json'
import { countryName } from '../lib/countries'
import { countryBounds, unwrapAntimeridian } from '../lib/geo'
import { STATUS_COLOR, type CountryStatus, type Pin, type PinKind } from '../lib/map-summary'

const LAND = '#f5f1e6'
const SEA = '#d5e4df'
const BORDER = '#acae9e'
const INK = '#192f37'
const PIN_COLOR: Record<PinKind, string> = { visited: INK, upcoming: '#9a6213', wish: '#c2493d' }
const WORLD = { center: [12, 28] as [number, number], zoom: 0.9 }
/** How much of the rest of the world shows through while zoomed into one country. */
const DIMMED = 0.35

interface Props {
  statuses: Record<string, CountryStatus>
  pins: Pin[]
  selected: string | null
  onSelect: (code: string | null) => void
  /** Zoom into this country, dimming the rest; null for the whole world. */
  focus?: string | null
}

/** A circular arrow. A fixed string, never data, so innerHTML is safe here. */
const RESET_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>'

/**
 * A button under the zoom buttons that puts the map back the way the page
 * opened it: the whole world, or the country being viewed.
 */
class ResetControl implements IControl {
  private box: HTMLDivElement | undefined
  constructor(private readonly onReset: () => void) {}

  onAdd(): HTMLElement {
    const box = document.createElement('div')
    box.className = 'maplibregl-ctrl maplibregl-ctrl-group'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'map-reset'
    button.title = 'Reset view'
    button.setAttribute('aria-label', 'Reset map view')
    button.innerHTML = RESET_ICON
    button.addEventListener('click', this.onReset)
    box.append(button)
    this.box = box
    return box
  }

  onRemove(): void {
    this.box?.remove()
  }
}

/** Full strength for the focused country, dimmed elsewhere; everything full without one. */
function focusOpacity(focus: string | null): ExpressionSpecification | number {
  return focus ? ['case', ['==', ['get', 'c'], focus], 1, DIMMED] : 1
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

export function TravelMap({ statuses, pins, selected, onSelect, focus = null }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const outlinesRef = useRef<FeatureCollection | null>(null)
  const pinsRef = useRef(pins)
  pinsRef.current = pins
  const zoomedRef = useRef(false)
  const focusRef = useRef(focus)
  focusRef.current = focus

  /**
   * Frame the map the way the page opens it: the whole world, or the focused
   * country with its pins. False if a country has nothing to frame.
   */
  function frame(map: MapLibreMap, code: string | null, duration: number): boolean {
    if (!code) {
      map.easeTo({ ...WORLD, duration })
      return true
    }
    const points = pinsRef.current
      .filter((p) => p.countryCode === code)
      .map((p): [number, number] => [p.longitude, p.latitude])
    const small = (countryPoints as unknown as Record<string, [number, number]>)[code]
    if (small) points.push(small)
    const bounds = outlinesRef.current && countryBounds(outlinesRef.current, code, points)
    if (!bounds) return false
    const narrow = map.getContainer().clientWidth < 640
    map.fitBounds(bounds, { padding: narrow ? 24 : 48, maxZoom: 6, duration })
    return true
  }
  const frameRef = useRef(frame)
  frameRef.current = frame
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
      outlinesRef.current = outlines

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
        center: WORLD.center,
        zoom: WORLD.zoom,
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
      m.addControl(new ResetControl(() => frameRef.current(m, focusRef.current, 700)), 'top-right')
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
        const f = hit[0]
        const code = (f?.properties?.c as string) || null
        // Touch screens have no hover: a tap on a pin names it.
        if (f?.layer.id === 'pins' && f.geometry.type === 'Point') {
          popup!
            .setLngLat(f.geometry.coordinates as [number, number])
            .setText(`${f.properties.name as string}, ${countryName(code ?? '')}`)
            .addTo(m)
        }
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

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    map.setPaintProperty('country-fill', 'fill-opacity', focusOpacity(focus))
    map.setPaintProperty('small-countries', 'circle-opacity', focusOpacity(focus))
    map.setPaintProperty('pins', 'circle-opacity', focusOpacity(focus))
    map.setPaintProperty('pins', 'circle-stroke-opacity', focusOpacity(focus))

    if (!focus) {
      // Back out to the world, but only if we zoomed in: leave the reader's own panning alone.
      if (zoomedRef.current) frame(map, null, 700)
      zoomedRef.current = false
      return
    }
    if (frame(map, focus, 900)) zoomedRef.current = true
  }, [ready, focus])

  return (
    <div className="relative h-[clamp(17rem,52svh,31rem)] overflow-hidden border border-ink/20 bg-[#d5e4df]">
      {/* MapLibre's stylesheet makes this element position: relative, so size it
          directly rather than with absolute positioning. */}
      <div
        ref={container}
        className="h-full w-full"
        aria-label={focus ? `Map of your travels in ${countryName(focus)}` : 'World map of your travels'}
        role="region"
      />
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
