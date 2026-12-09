import type { Kysely } from 'kysely'
import { ConflictError, ValidationError } from '../errors'
import type { Database, User } from '../db/schema'

export async function findUserById(db: Kysely<Database>, id: string): Promise<User | undefined> {
  return db.selectFrom('users').selectAll().where('id', '=', id).executeTakeFirst()
}

export async function findUserByIdentity(
  db: Kysely<Database>,
  issuer: string,
  subject: string,
): Promise<User | undefined> {
  return db
    .selectFrom('users')
    .selectAll()
    .where('oidc_issuer', '=', issuer)
    .where('oidc_subject', '=', subject)
    .executeTakeFirst()
}

export async function isHandleTaken(db: Kysely<Database>, handle: string): Promise<boolean> {
  const row = await db
    .selectFrom('users')
    .select('id')
    .where('handle', '=', handle)
    .executeTakeFirst()
  return Boolean(row)
}

export interface CreateUserInput {
  issuer: string
  subject: string
  /** Already validated and normalized (lib/handle.ts). */
  handle: string
  /** Canonical invite code, or null when no invite is needed. */
  inviteCode: string | null
}

/**
 * Create a user and, when an invite code is given, use it up in the same
 * transaction: a code can only ever admit one person.
 */
export async function createUser(db: Kysely<Database>, input: CreateUserInput): Promise<User> {
  try {
    return await db.transaction().execute(async (trx) => {
      const user = await trx
        .insertInto('users')
        .values({ oidc_issuer: input.issuer, oidc_subject: input.subject, handle: input.handle })
        .returningAll()
        .executeTakeFirstOrThrow()

      if (input.inviteCode !== null) {
        const used = await trx
          .updateTable('invite_codes')
          .set({ used_by: user.id, used_at: new Date() })
          .where('code', '=', input.inviteCode)
          .where('used_by', 'is', null)
          .where('revoked_at', 'is', null)
          .executeTakeFirst()
        if (used.numUpdatedRows === 0n) {
          throw new ValidationError('That invite code is not valid or has already been used.')
        }
      }
      return user
    })
  } catch (err) {
    if (isUniqueViolation(err, 'users_handle_key')) {
      throw new ConflictError('That handle is taken. Try another.')
    }
    if (isUniqueViolation(err, 'users_oidc_identity_key')) {
      throw new ConflictError('You already have an account. Sign in again to continue.')
    }
    throw err
  }
}

function isUniqueViolation(err: unknown, constraint: string): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { code?: string; constraint?: string; message?: string }
  return (
    e.code === '23505' && (e.constraint === constraint || Boolean(e.message?.includes(constraint)))
  )
}
