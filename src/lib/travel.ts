/** What the browser gets for trips and wishes. Shared by client and server. */
import type { DatePrecision } from './dates'

export interface PinPlace {
  id: number
  name: string
  countryCode: string
  latitude: number
  longitude: number
}

export interface TripView {
  id: string
  title: string | null
  startOn: string
  endOn: string | null
  precision: DatePrecision
  /** The dates are a guess, to be confirmed later. */
  approximate: boolean
  /** Private to the owner. */
  notes: string | null
  countries: string[]
  places: PinPlace[]
}

export interface WishView {
  id: string
  countryCode: string
  place: PinPlace | null
  note: string | null
}

export interface TravelData {
  trips: TripView[]
  wishes: WishView[]
}

export const MAX_TRIP_COUNTRIES = 30
export const MAX_TRIP_PLACES = 60
