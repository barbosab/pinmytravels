import type { Kysely } from 'kysely'
import type { Database, InviteCode } from '../db/schema'
import { generateInviteCode } from './codes'

export interface InviteListItem extends InviteCode {
  used_by_handle: string | null
}

export async function createInvite(db: Kysely<Database>, createdBy: string): Promise<string> {
  const code = generateInviteCode()
  await db.insertInto('invite_codes').values({ code, created_by: createdBy }).execute()
  return code
}

export async function listInvites(db: Kysely<Database>): Promise<InviteListItem[]> {
  return db
    .selectFrom('invite_codes')
    .leftJoin('users', 'users.id', 'invite_codes.used_by')
    .selectAll('invite_codes')
    .select('users.handle as used_by_handle')
    .orderBy('invite_codes.created_at', 'desc')
    .execute()
}

/** Revoke an unused code. Returns false if it doesn't exist or was already used or revoked. */
export async function revokeInvite(db: Kysely<Database>, code: string): Promise<boolean> {
  const res = await db
    .updateTable('invite_codes')
    .set({ revoked_at: new Date() })
    .where('code', '=', code)
    .where('used_by', 'is', null)
    .where('revoked_at', 'is', null)
    .executeTakeFirst()
  return res.numUpdatedRows > 0n
}
