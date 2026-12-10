/**
 * Turns what a form sent into checked values: known countries, places from
 * the place list (never coordinates from the browser), valid dates, and
 * screened text. Throws ValidationError with a message for the person.
 */
import { z } from 'zod'
import { isCountryCode } from '../../lib/countries'
import { checkTripDates, type DatePrecision } from '../../lib/dates'
import { NOTES_MAX_LENGTH, TITLE_MAX_LENGTH, cleanText } from '../../lib/text-screening'
import { MAX_TRIP_COUNTRIES, MAX_TRIP_PLACES, type PinPlace } from '../../lib/travel'
import { ValidationError } from '../errors'
import { getPlace } from '../places/places'

export const tripInputSchema = z.object({
  title: z.string().max(500).optional(),
  countries: z.array(z.string().max(3)).max(MAX_TRIP_COUNTRIES * 2),
  placeIds: z.array(z.number().int().positive()).max(MAX_TRIP_PLACES * 2),
  precision: z.enum(['day', 'month', 'year']),
  approximate: z.boolean().optional(),
  start: z.string().max(20),
  end: z.string().max(20).nullable().optional(),
  notes: z.string().max(10000).optional(),
})
export type TripInput = z.infer<typeof tripInputSchema>

export const wishInputSchema = z.object({
  countryCode: z.string().max(3).optional(),
  placeId: z.number().int().positive().optional(),
  note: z.string().max(10000).optional(),
})
export type WishInput = z.infer<typeof wishInputSchema>

export interface CheckedTrip {
  title: string | null
  notes: string | null
  precision: DatePrecision
  approximate: boolean
  startOn: string
  endOn: string | null
  countries: string[]
  places: PinPlace[]
}

function text(value: string | undefined, label: string, max: number): string | null {
  const r = cleanText(value, label, max)
  if (!r.ok) throw new ValidationError(r.reason)
  return r.value
}

function place(id: number): PinPlace {
  const p = getPlace(id)
  if (!p) throw new ValidationError('One of the places is not in the place list.')
  return { id: p.id, name: p.name, countryCode: p.countryCode, latitude: p.latitude, longitude: p.longitude }
}

export function checkTrip(input: TripInput): CheckedTrip {
  for (const code of input.countries) {
    if (!isCountryCode(code)) throw new ValidationError(`Unknown country: ${code}.`)
  }
  const places = [...new Set(input.placeIds)].map(place)
  if (places.length > MAX_TRIP_PLACES) {
    throw new ValidationError(`A trip can have at most ${MAX_TRIP_PLACES} places.`)
  }
  // Every place's country counts as visited too.
  const countries = [...new Set([...input.countries, ...places.map((p) => p.countryCode)])]
  if (countries.length === 0) throw new ValidationError('Add at least one country or place.')
  if (countries.length > MAX_TRIP_COUNTRIES) {
    throw new ValidationError(`A trip can have at most ${MAX_TRIP_COUNTRIES} countries.`)
  }
  const dates = checkTripDates({ precision: input.precision, start: input.start, end: input.end })
  if (!dates.valid) throw new ValidationError(dates.reason)

  return {
    title: text(input.title, 'Title', TITLE_MAX_LENGTH),
    notes: text(input.notes, 'Notes', NOTES_MAX_LENGTH),
    precision: input.precision,
    approximate: input.approximate ?? false,
    startOn: dates.startOn,
    endOn: dates.endOn,
    countries: countries.sort(),
    places,
  }
}

export interface CheckedWish {
  countryCode: string
  place: PinPlace | null
  note: string | null
}

export function checkWish(input: WishInput): CheckedWish {
  const note = text(input.note, 'Note', NOTES_MAX_LENGTH)
  if (input.placeId !== undefined) {
    const p = place(input.placeId)
    return { countryCode: p.countryCode, place: p, note }
  }
  if (!input.countryCode || !isCountryCode(input.countryCode)) {
    throw new ValidationError('Choose a country or a place.')
  }
  return { countryCode: input.countryCode, place: null, note }
}

export function checkWishNote(note: string | undefined): string | null {
  return text(note, 'Note', NOTES_MAX_LENGTH)
}
