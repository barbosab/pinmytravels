import { describe, expect, it } from 'vitest'
import { buildPassport, hashSeed, sharedPassportToday, tripCounts, tripLastDay, type StampTrip } from './passport'

const trip = (startOn: string, countries: string[], over: Partial<StampTrip> = {}): StampTrip => ({
  startOn,
  endOn: null,
  precision: 'day',
  countries,
  ...over,
})
const TODAY = '2026-12-08'

describe('which trips count', () => {
  it('knows the last day of a trip', () => {
    expect(tripLastDay(trip('2024-05-03', ['PT'], { endOn: '2024-05-12' }))).toBe('2024-05-12')
    expect(tripLastDay(trip('2024-05-03', ['PT']))).toBe('2024-05-03')
    expect(tripLastDay(trip('2024-02-01', ['PT'], { precision: 'month' }))).toBe('2024-02-29')
    expect(tripLastDay(trip('2024-11-01', ['PT'], { precision: 'month', endOn: '2024-12-01' }))).toBe('2024-12-31')
    expect(tripLastDay(trip('2015-01-01', ['PT'], { precision: 'year' }))).toBe('2015-12-31')
    expect(tripLastDay(trip('2015-01-01', ['PT'], { precision: 'year', endOn: '2017-01-01' }))).toBe('2017-12-31')
  })

  it('counts started trips for the owner, only finished ones when shared', () => {
    const underWay = trip('2026-12-01', ['PT'], { endOn: '2026-12-20' })
    const thisMonth = trip('2026-12-01', ['ES'], { precision: 'month' })
    const today = trip(TODAY, ['FR'])
    const future = trip('2027-04-01', ['JP'])
    const past = trip('2026-11-30', ['IT'])
    expect([underWay, thisMonth, today, future, past].map((t) => tripCounts(t, TODAY, 'owner'))).toEqual([
      true, true, true, false, true,
    ])
    expect([underWay, thisMonth, today, future, past].map((t) => tripCounts(t, TODAY, 'public'))).toEqual([
      false, false, false, false, true,
    ])
  })
})

describe('sharedPassportToday', () => {
  it('is never later than the local date anywhere in the world', () => {
    for (let hour = 0; hour < 48; hour++) {
      const now = new Date(Date.UTC(2026, 11, 8, hour, 30))
      const shared = sharedPassportToday(now)
      for (let offset = -12; offset <= 14; offset++) {
        const local = new Date(now.getTime() + offset * 3600_000).toISOString().slice(0, 10)
        expect(shared <= local).toBe(true)
      }
    }
    expect(sharedPassportToday(new Date('2026-12-08T03:00:00Z'))).toBe('2026-12-07')
  })
})

describe('buildPassport', () => {
  const trips = [
    trip('2023-03-20', ['MX', 'GT']),
    trip('2018-10-02', ['JP'], { endOn: '2018-10-12' }),
    trip('2019-06-01', ['IT'], { precision: 'month' }),
    trip('2019-09-14', ['IT']),
    trip('2027-04-01', ['KR']),
  ]

  it('stamps every country of every trip, oldest first, with dates for the owner', () => {
    const p = buildPassport('globetrotter', trips, TODAY, 'owner')
    expect(p.stamps.map((s) => `${s.countryCode} ${s.dateLabel}`)).toEqual([
      'JP 2 OCT 2018',
      'IT JUN 2019',
      'IT 14 SEP 2019',
      'GT 20 MAR 2023',
      'MX 20 MAR 2023',
    ])
    expect(p).toMatchObject({ handle: 'globetrotter', countryCount: 4, sinceYear: 2018 })
  })

  it('stamps a year-only trip with its year, and shares it once the year is over', () => {
    const thisYear = trip('2026-01-01', ['PT'], { precision: 'year' })
    const lastYear = trip('2025-01-01', ['ES'], { precision: 'year', approximate: true })
    expect(buildPassport('globetrotter', [thisYear, lastYear], TODAY, 'owner').stamps.map((s) => s.dateLabel)).toEqual([
      '~2025',
      '2026',
    ])
    expect(buildPassport('globetrotter', [thisYear, lastYear], TODAY, 'public').stamps.map((s) => s.countryCode)).toEqual([
      'ES',
    ])
  })

  it("marks a guessed date on the owner's stamps, not on a shared passport", () => {
    const guessed = [trip('2019-06-01', ['IT'], { precision: 'month', approximate: true }), trip('2023-03-20', ['MX'])]
    expect(buildPassport('globetrotter', guessed, TODAY, 'owner').stamps.map((s) => s.dateLabel)).toEqual([
      '~JUN 2019',
      '20 MAR 2023',
    ])
    expect(buildPassport('globetrotter', guessed, TODAY, 'public').stamps.map((s) => s.dateLabel)).toEqual([
      '2019',
      '2023',
    ])
  })

  it('shows only years when shared', () => {
    const p = buildPassport('globetrotter', trips, TODAY, 'public')
    expect(p.stamps.map((s) => s.dateLabel)).toEqual(['2018', '2019', '2019', '2023', '2023'])
    expect(JSON.stringify(p)).not.toMatch(/OCT|SEP|JUN|MAR|-\d\d-/)
  })

  it("seeds each stamp from country, year and order, so its look doesn't reveal the date", () => {
    const a = buildPassport('x', [trip('2019-06-01', ['IT'])], TODAY, 'public').stamps[0]!
    const b = buildPassport('x', [trip('2019-11-23', ['IT'])], TODAY, 'public').stamps[0]!
    expect(a.seed).toBe(b.seed)
    expect(a.seed).toBe(hashSeed('IT:2019:0'))
    const two = buildPassport('x', trips, TODAY, 'owner').stamps.filter((s) => s.countryCode === 'IT')
    expect(two[0]!.seed).not.toBe(two[1]!.seed)
  })

  it('handles an empty passport', () => {
    expect(buildPassport('x', [], TODAY, 'public')).toEqual({ handle: 'x', stamps: [], countryCount: 0, sinceYear: null })
  })
})

describe('home country', () => {
  const trips = [
    trip('2024-05-03', ['US']),
    trip('2024-07-01', ['CA', 'US'], { endOn: '2024-07-10' }),
    trip('2025-03-01', ['PT']),
  ]

  it('counts trips at home but stamps only other countries', () => {
    const p = buildPassport('alice', trips, TODAY, 'owner', 'US')
    expect(p.stamps.map((s) => s.countryCode)).toEqual(['CA', 'PT'])
    expect(p.countryCount).toBe(3)
    expect(p.sinceYear).toBe(2024)
  })

  it('never names the home country on a shared passport', () => {
    const p = buildPassport('alice', trips, TODAY, 'public', 'US')
    expect(JSON.stringify(p)).not.toContain('US')
    expect(p.countryCount).toBe(3)
  })

  it('stamps everything when no home country is set', () => {
    expect(buildPassport('alice', trips, TODAY, 'owner').stamps.map((s) => s.countryCode)).toEqual([
      'US',
      'CA',
      'US',
      'PT',
    ])
  })
})
