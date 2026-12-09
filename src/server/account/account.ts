/**
 * Your data: export everything you've added, or delete your account and all of
 * it. Deleting removes the user row; trips, places, wishes and the share link
 * go with it (ON DELETE CASCADE). Invites you created or used stay, without
 * your name on them.
 */
import type { Kysely } from 'kysely'
import type { TravelData } from '../../lib/travel'
import type { Database } from '../db/schema'
import { NotFoundError, ValidationError } from '../errors'
import { listTravel } from '../travel/repository'

export interface AccountExport {
  format: 'pinmytravels-export'
  version: 1
  exportedAt: string
  account: { handle: string; createdAt: string; passportShared: boolean }
  trips: Omit<TravelData['trips'][number], 'id'>[]
  wishes: Omit<TravelData['wishes'][number], 'id'>[]
}

export async function exportAccount(db: Kysely<Database>, userId: string, now = new Date()): Promise<AccountExport> {
  const user = await db
    .selectFrom('users')
    .select(['handle', 'created_at', 'share_token'])
    .where('id', '=', userId)
    .executeTakeFirst()
  if (!user) throw new NotFoundError()
  const { trips, wishes } = await listTravel(db, userId)
  return {
    format: 'pinmytravels-export',
    version: 1,
    exportedAt: now.toISOString(),
    account: {
      handle: user.handle,
      createdAt: user.created_at.toISOString(),
      passportShared: user.share_token !== null,
    },
    trips: trips.map(({ id: _id, ...t }) => t),
    wishes: wishes.map(({ id: _id, ...w }) => w),
  }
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
