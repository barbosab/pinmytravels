/**
 * What the map shows, worked out from trips and wishes: a status for each
 * country and the pins. Countries take the strongest status: home beats
 * visited beats upcoming beats wish list. Shared by the map and the lists.
 *
 * Home is only a color: trips there still pin their cities, and a trip that
 * has started still counts the home country as visited.
 */
import { isUpcoming } from './dates'
import type { TravelData, TripView } from './travel'

export type PinKind = 'visited' | 'upcoming' | 'wish'
export type CountryStatus = 'home' | PinKind

export interface Pin {
  placeId: number
  name: string
  countryCode: string
  latitude: number
  longitude: number
  kind: PinKind
}

export interface MapSummary {
  statuses: Record<string, CountryStatus>
  pins: Pin[]
  visitedCountries: string[]
}

const RANK: Record<CountryStatus, number> = { home: 4, visited: 3, upcoming: 2, wish: 1 }

export function summarize(data: TravelData, today: string, homeCountry: string | null = null): MapSummary {
  const statuses: Record<string, CountryStatus> = {}
  const pins = new Map<number, Pin>()
  const mark = (code: string, status: CountryStatus) => {
    const current = statuses[code]
    if (!current || RANK[status] > RANK[current]) statuses[code] = status
  }
  const visited = new Set<string>()
  const pin = (p: Omit<Pin, 'kind'>, kind: PinKind) => {
    const current = pins.get(p.placeId)
    if (!current || RANK[kind] > RANK[current.kind]) pins.set(p.placeId, { ...p, kind })
  }

  for (const trip of data.trips) {
    const kind: PinKind = isUpcoming(trip.startOn, today) ? 'upcoming' : 'visited'
    for (const code of trip.countries) {
      mark(code, kind)
      if (kind === 'visited') visited.add(code)
    }
    for (const p of trip.places) pin({ ...p, placeId: p.id }, kind)
  }
  for (const wish of data.wishes) {
    mark(wish.countryCode, 'wish')
    if (wish.place) pin({ ...wish.place, placeId: wish.place.id }, 'wish')
  }

  if (homeCountry) mark(homeCountry, 'home')

  const visitedCountries = [...visited].sort()
  return { statuses, pins: [...pins.values()], visitedCountries }
}

export interface CountryVisits {
  trips: number
  /** The earliest and latest trips there that have started; null until one has. */
  first: TripView | null
  last: TripView | null
  /** The soonest trip there that hasn't started yet. */
  next: TripView | null
}

/** How many trips include a country, and when they were. */
export function countryVisits(trips: TripView[], code: string, today: string): CountryVisits {
  const here = trips.filter((t) => t.countries.includes(code)).sort((a, b) => a.startOn.localeCompare(b.startOn))
  const started = here.filter((t) => !isUpcoming(t.startOn, today))
  return {
    trips: here.length,
    first: started[0] ?? null,
    last: started.at(-1) ?? null,
    next: here.find((t) => isUpcoming(t.startOn, today)) ?? null,
  }
}

export const STATUS_LABEL: Record<CountryStatus, string> = {
  home: 'Home',
  visited: 'Visited',
  upcoming: 'Upcoming trip',
  wish: 'On your wish list',
}

/** Map colors, also used by the legend. */
export const STATUS_COLOR: Record<CountryStatus, string> = {
  home: '#9b8ba9',
  visited: '#78a397',
  upcoming: '#deb16b',
  wish: '#d99786',
}

/** Pin colors, by kind. */
export const PIN_COLOR: Record<PinKind, string> = { visited: '#192f37', upcoming: '#9a6213', wish: '#c2493d' }
