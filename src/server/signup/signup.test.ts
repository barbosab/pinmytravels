import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '../db/schema'
import { createTestDb } from '../db/testing'
import { formatInviteCode } from '../invites/codes'
import { createInvite, listInvites, revokeInvite } from '../invites/repository'
import { needsInvite, signUp } from './signup'

let db: Kysely<Database>
const id = (subject: string) => ({ issuer: 'https://id.example.com', subject })

beforeEach(async () => {
  db = await createTestDb()
})
afterEach(async () => {
  await db.destroy()
})

async function admin() {
  return signUp(db, { ...id('admin'), handle: 'boss', mode: 'invite', isAdmin: true })
}

describe('signUp', () => {
  it('needs an invite only in invite mode for non-admins', () => {
    expect(needsInvite('invite', false)).toBe(true)
    expect(needsInvite('invite', true)).toBe(false)
    expect(needsInvite('open', false)).toBe(false)
  })

  it('lets an admin sign up without an invite', async () => {
    const user = await admin()
    expect(user.handle).toBe('boss')
  })

  it('requires an invite code in invite mode', async () => {
    await expect(
      signUp(db, { ...id('u1'), handle: 'wanderer', mode: 'invite', isAdmin: false }),
    ).rejects.toThrow(/invite code is needed/)
  })

  it('uses up an invite exactly once', async () => {
    const boss = await admin()
    const code = await createInvite(db, boss.id)
    const display = formatInviteCode(code).toUpperCase()

    const u1 = await signUp(db, { ...id('u1'), handle: 'Wanderer', inviteCode: display, mode: 'invite', isAdmin: false })
    expect(u1.handle).toBe('wanderer')
    await expect(
      signUp(db, { ...id('u2'), handle: 'second', inviteCode: code, mode: 'invite', isAdmin: false }),
    ).rejects.toThrow(/not valid or has already been used/)

    // The failed attempt left no account behind.
    const count = await db.selectFrom('users').select(db.fn.countAll().as('n')).executeTakeFirstOrThrow()
    expect(Number(count.n)).toBe(2)
    const [invite] = await listInvites(db)
    expect(invite!.used_by_handle).toBe('wanderer')
  })

  it('rejects a revoked invite', async () => {
    const boss = await admin()
    const code = await createInvite(db, boss.id)
    expect(await revokeInvite(db, code)).toBe(true)
    expect(await revokeInvite(db, code)).toBe(false)
    await expect(
      signUp(db, { ...id('u1'), handle: 'wanderer', inviteCode: code, mode: 'invite', isAdmin: false }),
    ).rejects.toThrow(/not valid/)
  })

  it('rejects a taken handle', async () => {
    await admin()
    await expect(signUp(db, { ...id('u1'), handle: 'BOSS', mode: 'open', isAdmin: false })).rejects.toThrow(
      /handle is taken/,
    )
  })

  it('returns the existing account when signing up twice', async () => {
    const first = await admin()
    const again = await signUp(db, { ...id('admin'), handle: 'other', mode: 'invite', isAdmin: false })
    expect(again.id).toBe(first.id)
  })

  it('rejects an invalid handle', async () => {
    await expect(signUp(db, { ...id('u1'), handle: 'abc!', mode: 'open', isAdmin: false })).rejects.toThrow(
      /Use letters/,
    )
  })
})
