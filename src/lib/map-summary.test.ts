import { describe, expect, it } from 'vitest'
import { summarize } from './map-summary'
import type { TravelData } from './travel'

const lisbon = { id: 2267057, name: 'Lisbon', countryCode: 'PT', latitude: 38.7, longitude: -9.1 }
const kyoto = { id: 1857910, name: 'Kyoto', countryCode: 'JP', latitude: 35, longitude: 135.7 }

const trip = (id: string, startOn: string, countries: string[], places = [] as (typeof lisbon)[]) => ({
  id,
  title: null,
  startOn,
  endOn: null,
  precision: 'day' as const,
  notes: null,
  countries,
  places,
})

describe('summarize', () => {
  it('gives each country its strongest status', () => {
    const data: TravelData = {
      trips: [trip('a', '2024-05-03', ['PT'], [lisbon]), trip('b', '2030-04-01', ['JP', 'PT'], [kyoto])],
      wishes: [
        { id: 'w1', countryCode: 'JP', place: null, note: null },
        { id: 'w2', countryCode: 'IS', place: null, note: null },
        { id: 'w3', countryCode: 'PT', place: lisbon, note: null },
      ],
    }
    const s = summarize(data, '2026-12-08')
    expect(s.statuses).toEqual({ PT: 'visited', JP: 'upcoming', IS: 'wish' })
    expect(s.visitedCountries).toEqual(['PT'])
    expect(s.pins.map((p) => [p.name, p.kind]).sort()).toEqual([
      ['Kyoto', 'upcoming'],
      ['Lisbon', 'visited'],
    ])
  })

  it('handles nothing at all', () => {
    expect(summarize({ trips: [], wishes: [] }, '2026-12-08')).toEqual({
      statuses: {},
      pins: [],
      visitedCountries: [],
    })
  })
})
