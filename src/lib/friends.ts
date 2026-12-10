/**
 * Travel friends: what one friend sees of another, and how two people's
 * travels overlap. Shared by browser and server.
 *
 * A friend sees what a shared passport shows (the countries and years of
 * trips that have ended) and, only if the owner turns them on for that
 * friend, the cities of those trips and their wish list. Never notes, titles,
 * exact dates, the home country, or trips under way or still to come.
 */
import { countryName } from './countries'
import { tripCounts } from './passport'
import type { PinPlace, TravelData } from './travel'

export const MAX_FRIENDS = 100
export const MAX_OPEN_INVITES = 5
export const INVITE_DAYS = 7

export interface VisitedCountry {
  code: string
  /** Years with a counted trip there, oldest first. */
  years: number[]
}

export interface Travels {
  countries: VisitedCountry[]
  /** Cities of counted trips; null when not shared. */
  places: PinPlace[] | null
  /** The wish list's countries and cities; null when not shared. */
  wishes: { countries: string[]; places: PinPlace[] } | null
}

export interface FriendTravels extends Travels {
  id: string
  handle: string
}

/** What each side of a friendship shows the other, beyond countries and years. */
export interface ShareSettings {
  cities: boolean
  wishes: boolean
}

export interface ShareOptions extends ShareSettings {
  today: string
  /** 'owner': your own trips that have started. 'friend': trips that have ended, without the home country. */
  mode: 'owner' | 'friend'
  home?: string | null
}

/** Reduce someone's trips and wishes to what the overlap uses (and, in 'friend' mode, all a friend may see). */
export function shareableTravels(data: TravelData, opts: ShareOptions): Travels {
  const hidden = opts.mode === 'friend' ? (opts.home ?? null) : null
  const counted = data.trips.filter((t) => tripCounts(t, opts.today, opts.mode === 'owner' ? 'owner' : 'public'))

  const years = new Map<string, Set<number>>()
  const places = new Map<number, PinPlace>()
  for (const trip of counted) {
    const year = Number(trip.startOn.slice(0, 4))
    for (const code of trip.countries) {
      if (code === hidden) continue
      if (!years.has(code)) years.set(code, new Set())
      years.get(code)!.add(year)
    }
    for (const p of trip.places) if (p.countryCode !== hidden) places.set(p.id, pinPlace(p))
  }

  const wishCountries = new Set<string>()
  const wishPlaces = new Map<number, PinPlace>()
  for (const w of data.wishes) {
    if (w.countryCode === hidden) continue
    wishCountries.add(w.countryCode)
    if (w.place) wishPlaces.set(w.place.id, pinPlace(w.place))
  }

  return {
    countries: [...years]
      .map(([code, ys]) => ({ code, years: [...ys].sort((a, b) => a - b) }))
      .sort((a, b) => a.code.localeCompare(b.code)),
    places: opts.cities ? [...places.values()].sort(byName) : null,
    wishes: opts.wishes
      ? { countries: [...wishCountries].sort(), places: [...wishPlaces.values()].sort(byName) }
      : null,
  }
}

/** Copy only the fields a pin needs, so nothing else can ride along. */
function pinPlace(p: PinPlace): PinPlace {
  return { id: p.id, name: p.name, countryCode: p.countryCode, latitude: p.latitude, longitude: p.longitude }
}

const byName = (a: PinPlace, b: PinPlace) => a.name.localeCompare(b.name) || a.id - b.id

export type OverlapKind = 'both' | 'me' | 'them' | 'wish'
export type PinOwner = 'both' | 'me' | 'them'

export interface CommonCountry {
  code: string
  myYears: number[]
  theirYears: number[]
}

export interface Overlap {
  /** Countries either of you has been to, plus ones you both want to visit. */
  statuses: Record<string, OverlapKind>
  common: CommonCountry[]
  onlyMe: string[]
  onlyThem: string[]
  /** Countries on both wish lists that neither of you has been to. Empty unless they share their wish list. */
  bothWish: string[]
  /** Both of your cities, when they share theirs; empty otherwise. */
  pins: (PinPlace & { owner: PinOwner })[]
}

const byCountryName = (a: string, b: string) => countryName(a).localeCompare(countryName(b))

export function overlap(mine: Travels, theirs: Travels): Overlap {
  const myYears = new Map(mine.countries.map((c) => [c.code, c.years]))
  const theirYears = new Map(theirs.countries.map((c) => [c.code, c.years]))
  const statuses: Record<string, OverlapKind> = {}
  const common: CommonCountry[] = []
  const onlyMe: string[] = []
  const onlyThem: string[] = []

  for (const [code, years] of myYears) {
    const theirs = theirYears.get(code)
    if (theirs) {
      statuses[code] = 'both'
      common.push({ code, myYears: years, theirYears: theirs })
    } else {
      statuses[code] = 'me'
      onlyMe.push(code)
    }
  }
  for (const code of theirYears.keys()) {
    if (!myYears.has(code)) {
      statuses[code] = 'them'
      onlyThem.push(code)
    }
  }

  const bothWish: string[] = []
  if (theirs.wishes && mine.wishes) {
    const wanted = new Set(mine.wishes.countries)
    for (const code of theirs.wishes.countries) {
      if (wanted.has(code) && !statuses[code]) {
        statuses[code] = 'wish'
        bothWish.push(code)
      }
    }
  }

  const pins = new Map<number, PinPlace & { owner: PinOwner }>()
  if (theirs.places) {
    for (const p of mine.places ?? []) pins.set(p.id, { ...p, owner: 'me' })
    for (const p of theirs.places) {
      pins.set(p.id, { ...p, owner: pins.has(p.id) ? 'both' : 'them' })
    }
  }

  return {
    statuses,
    common: common.sort((a, b) => byCountryName(a.code, b.code)),
    onlyMe: onlyMe.sort(byCountryName),
    onlyThem: onlyThem.sort(byCountryName),
    bothWish: bothWish.sort(byCountryName),
    pins: [...pins.values()],
  }
}
