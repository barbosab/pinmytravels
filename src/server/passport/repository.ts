/**
 * Passports and their share links. A share link is /p/<token>, where the token
 * is 128 random bits: knowing the link is the only way in. Turning sharing
 * off, or making a new link, makes the old link stop working at once.
 */
import { randomBytes } from 'node:crypto'
import type { Kysely } from 'kysely'
import { buildPassport, type PassportView } from '../../lib/passport'
import type { Database } from '../db/schema'
import { NotFoundError } from '../errors'

export const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/

export function newShareToken(): string {
  return randomBytes(16).toString('base64url')
}

async function stampTrips(db: Kysely<Database>, userId: string) {
  const [trips, countries] = await Promise.all([
    db
      .selectFrom('trips')
      .select(['id', 'start_on', 'end_on', 'date_precision', 'dates_approximate'])
      .where('user_id', '=', userId)
      .execute(),
    db
      .selectFrom('trip_countries')
      .innerJoin('trips', 'trips.id', 'trip_countries.trip_id')
      .select(['trip_countries.trip_id', 'trip_countries.country_code'])
      .where('trips.user_id', '=', userId)
      .execute(),
  ])
  return trips.map((t) => ({
    startOn: t.start_on,
    endOn: t.end_on,
    precision: t.date_precision,
    approximate: t.dates_approximate,
    countries: countries.filter((c) => c.trip_id === t.id).map((c) => c.country_code),
  }))
}

export async function getOwnPassport(
  db: Kysely<Database>,
  user: { id: string; handle: string },
  today: string,
): Promise<{ passport: PassportView; shareToken: string | null }> {
  const row = await db
    .selectFrom('users')
    .select(['share_token', 'home_country'])
    .where('id', '=', user.id)
    .executeTakeFirstOrThrow()
  return {
    passport: buildPassport(user.handle, await stampTrips(db, user.id), today, 'owner', row.home_country),
    shareToken: row.share_token,
  }
}

/** A shared passport by its token, or undefined. Countries and years of finished trips only. */
export async function getSharedPassport(
  db: Kysely<Database>,
  token: string,
  today: string,
): Promise<PassportView | undefined> {
  if (!SHARE_TOKEN_PATTERN.test(token)) return undefined
  const user = await db
    .selectFrom('users')
    .select(['id', 'handle', 'home_country'])
    .where('share_token', '=', token)
    .executeTakeFirst()
  if (!user) return undefined
  return buildPassport(user.handle, await stampTrips(db, user.id), today, 'public', user.home_country)
}

/** Turn sharing on with a new link (replacing any old one), or off. Returns the token. */
export async function setSharing(db: Kysely<Database>, userId: string, enabled: boolean): Promise<string | null> {
  const token = enabled ? newShareToken() : null
  const res = await db.updateTable('users').set({ share_token: token }).where('id', '=', userId).executeTakeFirst()
  if (res.numUpdatedRows === 0n) throw new NotFoundError()
  return token
}
