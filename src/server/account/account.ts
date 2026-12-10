/**
 * Your data: set your home country, export everything you've added, or delete
 * your account and all of it. Deleting removes the user row; trips, places, wishes, friendships, friend
 * invites and the share link go with it (ON DELETE CASCADE). Invites you created or used stay, without
 * your name on them.
 */
import type { Kysely } from 'kysely'
import { isCountryCode } from '../../lib/countries'
import type { TravelData } from '../../lib/travel'
import type { Database } from '../db/schema'
import { NotFoundError, ValidationError } from '../errors'
import { exportFriends } from '../friends/repository'
import { listTravel } from '../travel/repository'

export interface AccountExport {
  format: 'pinmytravels-export'
  version: 1
  exportedAt: string
  account: { handle: string; createdAt: string; passportShared: boolean; homeCountry: string | null }
  trips: Omit<TravelData['trips'][number], 'id'>[]
  wishes: Omit<TravelData['wishes'][number], 'id'>[]
  friends: Awaited<ReturnType<typeof exportFriends>>
}

export async function exportAccount(db: Kysely<Database>, userId: string, now = new Date()): Promise<AccountExport> {
  const user = await db
    .selectFrom('users')
    .select(['handle', 'created_at', 'share_token', 'home_country'])
    .where('id', '=', userId)
    .executeTakeFirst()
  if (!user) throw new NotFoundError()
  const [{ trips, wishes }, friends] = await Promise.all([listTravel(db, userId), exportFriends(db, userId)])
  return {
    format: 'pinmytravels-export',
    version: 1,
    exportedAt: now.toISOString(),
    account: {
      handle: user.handle,
      createdAt: user.created_at.toISOString(),
      passportShared: user.share_token !== null,
      homeCountry: user.home_country,
    },
    trips: trips.map(({ id: _id, ...t }) => t),
    wishes: wishes.map(({ id: _id, ...w }) => w),
    friends,
  }
}

/** Set or clear (null) the country someone lives in. */
export async function setHomeCountry(db: Kysely<Database>, userId: string, code: string | null): Promise<void> {
  if (code !== null && !isCountryCode(code)) throw new ValidationError(`Unknown country: ${code}.`)
  const res = await db.updateTable('users').set({ home_country: code }).where('id', '=', userId).executeTakeFirst()
  if (res.numUpdatedRows === 0n) throw new NotFoundError()
}

/** Delete the account. `confirmHandle` must match, so it can't happen by accident. */
export async function deleteAccount(db: Kysely<Database>, userId: string, confirmHandle: string): Promise<void> {
  const user = await db.selectFrom('users').select('handle').where('id', '=', userId).executeTakeFirst()
  if (!user) throw new NotFoundError()
  if (confirmHandle.trim().replace(/^@/, '').toLowerCase() !== user.handle) {
    throw new ValidationError('Type your handle exactly to confirm.')
  }
  await db.deleteFrom('users').where('id', '=', userId).execute()
}
