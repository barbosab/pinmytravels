/**
 * What the map shows, worked out from trips and wishes: a status for each
 * country and the pins. Countries take the strongest status: visited beats
 * upcoming beats wish list. Shared by the map and the lists.
 */
import { isUpcoming } from './dates'
import type { TravelData } from './travel'

export type CountryStatus = 'visited' | 'upcoming' | 'wish'
export type PinKind = CountryStatus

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

const RANK: Record<CountryStatus, number> = { visited: 3, upcoming: 2, wish: 1 }

export function summarize(data: TravelData, today: string): MapSummary {
  const statuses: Record<string, CountryStatus> = {}
  const pins = new Map<number, Pin>()
  const mark = (code: string, status: CountryStatus) => {
    const current = statuses[code]
    if (!current || RANK[status] > RANK[current]) statuses[code] = status
  }
  const pin = (p: Omit<Pin, 'kind'>, kind: PinKind) => {
    const current = pins.get(p.placeId)
    if (!current || RANK[kind] > RANK[current.kind]) pins.set(p.placeId, { ...p, kind })
  }

  for (const trip of data.trips) {
    const kind: CountryStatus = isUpcoming(trip.startOn, today) ? 'upcoming' : 'visited'
    for (const code of trip.countries) mark(code, kind)
    for (const p of trip.places) pin({ ...p, placeId: p.id }, kind)
  }
  for (const wish of data.wishes) {
    mark(wish.countryCode, 'wish')
    if (wish.place) pin({ ...wish.place, placeId: wish.place.id }, 'wish')
  }

  const visitedCountries = Object.keys(statuses)
    .filter((c) => statuses[c] === 'visited')
    .sort()
  return { statuses, pins: [...pins.values()], visitedCountries }
}

export const STATUS_LABEL: Record<CountryStatus, string> = {
  visited: 'Visited',
  upcoming: 'Upcoming trip',
  wish: 'On your wish list',
}

/** Map colors, also used by the legend. */
export const STATUS_COLOR: Record<CountryStatus, string> = {
  visited: '#2f8f9d',
  upcoming: '#e8a33d',
  wish: '#e9a99f',
}
