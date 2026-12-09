import type { Kysely } from 'kysely'
import { validateHandle } from '../../lib/handle'
import type { SignupMode } from '../config/env'
import type { Database, User } from '../db/schema'
import { ValidationError } from '../errors'
import { normalizeInviteCode } from '../invites/codes'
import { createUser, findUserByIdentity } from '../users/repository'

export interface SignUpInput {
  issuer: string
  subject: string
  handle: string
  inviteCode?: string
  mode: SignupMode
  isAdmin: boolean
}

/** Whether this person needs an invite code to create an account. */
export function needsInvite(mode: SignupMode, isAdmin: boolean): boolean {
  return mode === 'invite' && !isAdmin
}

/**
 * Create the account for a signed-in identity. Signing up twice returns the
 * existing account. In invite mode, everyone but administrators needs an
 * unused code.
 */
export async function signUp(db: Kysely<Database>, input: SignUpInput): Promise<User> {
  const existing = await findUserByIdentity(db, input.issuer, input.subject)
  if (existing) return existing

  const check = validateHandle(input.handle)
  if (!check.valid) throw new ValidationError(check.reason)

  let inviteCode: string | null = null
  if (needsInvite(input.mode, input.isAdmin)) {
    inviteCode = normalizeInviteCode(input.inviteCode ?? '')
    if (!inviteCode) throw new ValidationError('An invite code is needed to sign up.')
  }

  return createUser(db, {
    issuer: input.issuer,
    subject: input.subject,
    handle: check.handle,
    inviteCode,
  })
}
