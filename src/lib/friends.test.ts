import { describe, expect, it } from 'vitest'
import { overlap, shareableTravels, type Travels } from './friends'
import type { PinPlace, TravelData, TripView } from './travel'

const place = (id: number, countryCode: string, name = `Place ${id}`): PinPlace => ({
  id,
  name,
  countryCode,
  latitude: 0,
  longitude: 0,
})

const trip = (startOn: string, endOn: string | null, countries: string[], places: PinPlace[] = []): TripView => ({
  id: startOn,
  title: 'Title',
  startOn,
  endOn,
  precision: 'day',
  approximate: false,
  notes: 'Notes',
  countries,
  places,
})

const data: TravelData = {
  trips: [
    trip('2019-06-03', '2019-06-10', ['IT'], [place(1, 'IT')]),
    trip('2023-06-03', '2023-06-10', ['IT', 'FR'], [place(2, 'FR')]),
    trip('2021-01-01', '2021-01-02', ['US'], [place(3, 'US')]),
    // Under way on the 8th.
    trip('2026-12-07', '2026-12-09', ['PT'], [place(4, 'PT')]),
  ],
  wishes: [
    { id: 'w1', countryCode: 'JP', place: null, note: 'Secret' },
    { id: 'w2', countryCode: 'IS', place: place(5, 'IS'), note: null },
    { id: 'w3', countryCode: 'US', place: null, note: null },
  ],
}

describe('shareableTravels', () => {
  it("gives a friend finished trips' countries and years, without home", () => {
    const t = shareableTravels(data, { today: '2026-12-08', mode: 'friend', home: 'US', cities: true, wishes: true })
    expect(t).toEqual({
      countries: [
        { code: 'FR', years: [2023] },
        { code: 'IT', years: [2019, 2023] },
      ],
      places: [place(1, 'IT'), place(2, 'FR')],
      wishes: { countries: ['IS', 'JP'], places: [place(5, 'IS')] },
    })
    expect(JSON.stringify(t)).not.toMatch(/Secret|Notes|Title|2019-06/)
  })

  it('leaves out cities and wishes unless shared', () => {
    const t = shareableTravels(data, { today: '2026-12-08', mode: 'friend', cities: false, wishes: false })
    expect(t.places).toBeNull()
    expect(t.wishes).toBeNull()
    expect(t.countries.map((c) => c.code)).toEqual(['FR', 'IT', 'US'])
  })

  it('counts your own trips once they start, home included', () => {
    const t = shareableTravels(data, { today: '2026-12-08', mode: 'owner', home: 'US', cities: true, wishes: true })
    expect(t.countries.map((c) => c.code)).toEqual(['FR', 'IT', 'PT', 'US'])
    expect(t.wishes?.countries).toEqual(['IS', 'JP', 'US'])
  })
})

describe('overlap', () => {
  const mine: Travels = {
    countries: [
      { code: 'IT', years: [2019] },
      { code: 'FR', years: [2020] },
    ],
    places: [place(1, 'IT'), place(2, 'FR')],
    wishes: { countries: ['JP', 'IS', 'DE'], places: [] },
  }
  const theirs: Travels = {
    countries: [
      { code: 'IT', years: [2015, 2022] },
      { code: 'ES', years: [2018] },
    ],
    places: [place(1, 'IT'), place(9, 'ES')],
    wishes: { countries: ['JP', 'FR', 'NO'], places: [] },
  }

  it('sorts countries into both, only you and only them', () => {
    const o = overlap(mine, theirs)
    expect(o.common).toEqual([{ code: 'IT', myYears: [2019], theirYears: [2015, 2022] }])
    expect(o.onlyMe).toEqual(['FR'])
    expect(o.onlyThem).toEqual(['ES'])
    // Japan is on both wish lists; France is visited, so it isn't a shared wish.
    expect(o.bothWish).toEqual(['JP'])
    expect(o.statuses).toEqual({ IT: 'both', FR: 'me', ES: 'them', JP: 'wish' })
    expect(o.pins.map((p) => [p.id, p.owner])).toEqual([
      [1, 'both'],
      [2, 'me'],
      [9, 'them'],
    ])
  })

  it('shows no shared wishes or pins when they keep theirs private', () => {
    const o = overlap(mine, { ...theirs, places: null, wishes: null })
    expect(o.bothWish).toEqual([])
    expect(o.pins).toEqual([])
    expect(o.statuses.JP).toBeUndefined()
  })

  it('sorts lists by country name', () => {
    const o = overlap(mine, {
      countries: [
        { code: 'ES', years: [2018] },
        { code: 'AT', years: [2018] },
        { code: 'DE', years: [2018] },
      ],
      places: null,
      wishes: null,
    })
    expect(o.onlyThem).toEqual(['AT', 'DE', 'ES'])
  })
})
