/**
 * The passport: one stamp per country per trip that has started (the owner's
 * view) or ended (a shared passport). Shared by browser and server.
 *
 * A shared passport shows countries and years only. Each stamp's look comes
 * from a seed built from the country, the year and its order within that
 * year, never the exact date, so the design can't be worked back to a date.
 *
 * Trips in the person's home country count toward their countries but get no
 * stamp: nobody stamps your passport at home. The home country itself is never
 * named on a passport.
 */
import type { DatePrecision } from './dates'

export type PassportMode = 'owner' | 'public'

export interface StampView {
  key: string
  countryCode: string
  /**
   * What the stamp says under the country: "3 MAY 2024", "MAY 2024", "2024", "~MAY 2024" (a
   * guessed date) or, shared, "2024".
   */
  dateLabel: string
  seed: number
}

export interface PassportView {
  handle: string
  stamps: StampView[]
  countryCount: number
  sinceYear: number | null
}

export interface StampTrip {
  startOn: string
  endOn: string | null
  precision: DatePrecision
  /** The dates are a guess: the owner's stamps say so; a shared passport, with years only, doesn't. */
  approximate?: boolean
  countries: string[]
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** The last day a trip could still be going on. */
export function tripLastDay(trip: StampTrip): string {
  const end = trip.endOn ?? trip.startOn
  if (trip.precision === 'day') return end
  if (trip.precision === 'year') return `${end.slice(0, 4)}-12-31`
  const [y, m] = end.split('-').map(Number) as [number, number]
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${end.slice(0, 7)}-${String(last).padStart(2, '0')}`
}

/**
 * The date a shared passport treats as today: yesterday in UTC. Every time
 * zone's local date is at least that, so a trip only appears once it has
 * ended wherever its traveller is: up to a day late, never early.
 */
export function sharedPassportToday(now = new Date()): string {
  return new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/** Shared passports leave out trips that haven't finished: no "away right now". */
export function tripCounts(trip: StampTrip, today: string, mode: PassportMode): boolean {
  return mode === 'owner' ? trip.startOn <= today : tripLastDay(trip) < today
}

/** FNV-1a: a small, stable string hash. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function dateLabel(trip: StampTrip, mode: PassportMode): string {
  const [y, m, d] = trip.startOn.split('-').map(Number) as [number, number, number]
  if (mode === 'public') return String(y)
  const label =
    trip.precision === 'year' ? String(y) : trip.precision === 'month' ? `${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]} ${y}`
  return trip.approximate ? `~${label}` : label
}

export function buildPassport(
  handle: string,
  trips: StampTrip[],
  today: string,
  mode: PassportMode,
  homeCountry: string | null = null,
): PassportView {
  const counted = trips
    .filter((t) => tripCounts(t, today, mode))
    .sort((a, b) => a.startOn.localeCompare(b.startOn))

  const perCountryYear = new Map<string, number>()
  const stamps: StampView[] = []
  for (const trip of counted) {
    const year = trip.startOn.slice(0, 4)
    for (const countryCode of [...trip.countries].sort()) {
      if (countryCode === homeCountry) continue
      const k = `${countryCode}:${year}`
      const ordinal = perCountryYear.get(k) ?? 0
      perCountryYear.set(k, ordinal + 1)
      stamps.push({
        key: String(stamps.length),
        countryCode,
        dateLabel: dateLabel(trip, mode),
        seed: hashSeed(`${k}:${ordinal}`),
      })
    }
  }

  return {
    handle,
    stamps,
    countryCount: new Set(counted.flatMap((t) => t.countries)).size,
    sinceYear: counted[0] ? Number(counted[0].startOn.slice(0, 4)) : null,
  }
}
