/**
 * The place list behind pins: populated places of at least 15,000 people,
 * plus every capital, from GeoNames (src/data/README.md). Pins snap to these,
 * so nobody can drop a pin on a street address. Server-only: the list stays
 * out of the browser bundle, and searches never leave the server.
 */
import data from './cities.json'
import { foldForSearch } from '../../lib/countries'

type Row = [id: number, name: string, country: string, admin: string, lat: number, lon: number, pop: number]

export interface Place {
  id: number
  name: string
  countryCode: string
  /** A letter code for the region (US states, for example), or empty. */
  region: string
  latitude: number
  longitude: number
}

interface Indexed extends Place {
  folded: string
  words: string[]
}

let index: { list: Indexed[]; byId: Map<number, Indexed> } | undefined

function load() {
  if (!index) {
    // Rows are sorted by population, largest first; searches keep that order.
    const list = (data as Row[]).map(([id, name, countryCode, region, latitude, longitude]) => {
      const folded = foldForSearch(name)
      return { id, name, countryCode, region, latitude, longitude, folded, words: folded.split(/[\s'-]+/) }
    })
    index = { list, byId: new Map(list.map((p) => [p.id, p])) }
  }
  return index
}

const toPlace = ({ id, name, countryCode, region, latitude, longitude }: Indexed): Place => ({
  id,
  name,
  countryCode,
  region,
  latitude,
  longitude,
})

export function getPlace(id: number): Place | undefined {
  const p = load().byId.get(id)
  return p && toPlace(p)
}

/**
 * Places whose name starts with the query (or has a word that does), largest
 * first. Optionally only in some countries.
 */
export function searchPlaces(query: string, options: { countries?: string[]; limit?: number } = {}): Place[] {
  const q = foldForSearch(query)
  if (q.length < 2) return []
  const limit = Math.min(options.limit ?? 8, 20)
  const countries = options.countries?.length ? new Set(options.countries) : undefined

  const starts: Indexed[] = []
  const wordStarts: Indexed[] = []
  for (const p of load().list) {
    if (countries && !countries.has(p.countryCode)) continue
    if (p.folded.startsWith(q)) {
      starts.push(p)
      if (starts.length >= limit) break
    } else if (wordStarts.length < limit && p.words.some((w) => w.startsWith(q))) {
      wordStarts.push(p)
    }
  }
  return [...starts, ...wordStarts].slice(0, limit).map(toPlace)
}
