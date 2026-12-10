/**
 * Table types for Kysely. They describe the database after every migration in
 * ./migrations has run; change both together.
 */
import type { ColumnType, Generated, Insertable, Selectable } from 'kysely'

type CreatedAt = ColumnType<Date, Date | undefined, never>

export interface UsersTable {
  id: Generated<string>
  /** The identity provider's issuer and subject: together, who signed in. */
  oidc_issuer: string
  oidc_subject: string
  /** Public name chosen at sign-up. Stored lower case; unique. */
  handle: string
  created_at: CreatedAt
  /** The secret in a shared passport's link (/p/<token>); null when not shared. */
  share_token: ColumnType<string | null, string | null | undefined, string | null>
  /**
   * Where the person lives, as a country code; null when not set. Private: it
   * colors their own map and keeps that country off their passport stamps.
   */
  home_country: ColumnType<string | null, string | null | undefined, string | null>
}

export interface InviteCodesTable {
  code: string
  created_by: string | null
  created_at: CreatedAt
  used_by: string | null
  used_at: Date | null
  revoked_at: Date | null
}

/** Dates are 'YYYY-MM-DD' strings (client.ts turns off pg's Date parsing). */
export interface TripsTable {
  id: Generated<string>
  user_id: string
  title: string | null
  start_on: string
  end_on: string | null
  /** 'month': only the year and month are known; dates hold the 1st. 'year': only the year; dates hold 1 January. */
  date_precision: 'day' | 'month' | 'year'
  /** The dates are a guess, to be confirmed. */
  dates_approximate: ColumnType<boolean, boolean | undefined, boolean>
  /** Private: shown only to the trip's owner. */
  notes: string | null
  created_at: CreatedAt
  updated_at: ColumnType<Date, Date | undefined, Date>
}

export interface TripCountriesTable {
  trip_id: string
  country_code: string
}

export interface TripPlacesTable {
  trip_id: string
  place_id: number
  name: string
  country_code: string
  latitude: number
  longitude: number
}

export interface WishesTable {
  id: Generated<string>
  user_id: string
  country_code: string
  place_id: number | null
  place_name: string | null
  latitude: number | null
  longitude: number | null
  note: string | null
  created_at: CreatedAt
}

/** A one-time friend invite link. Only a hash of the link's secret is kept. */
export interface FriendInvitesTable {
  token_hash: string
  created_by: string
  created_at: CreatedAt
  expires_at: Date
}

/**
 * One direction of a friendship: what user_id shows friend_id. Every
 * friendship has both rows, written and removed together.
 */
export interface FriendshipsTable {
  user_id: string
  friend_id: string
  shares_cities: ColumnType<boolean, boolean | undefined, boolean>
  shares_wishes: ColumnType<boolean, boolean | undefined, boolean>
  created_at: CreatedAt
}

export interface Database {
  users: UsersTable
  invite_codes: InviteCodesTable
  trips: TripsTable
  trip_countries: TripCountriesTable
  trip_places: TripPlacesTable
  wishes: WishesTable
  friend_invites: FriendInvitesTable
  friendships: FriendshipsTable
}

export type User = Selectable<UsersTable>
export type NewUser = Insertable<UsersTable>
export type InviteCode = Selectable<InviteCodesTable>
export type Trip = Selectable<TripsTable>
export type Wish = Selectable<WishesTable>
