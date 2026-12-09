import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '../db/schema'
import { createTestDb } from '../db/testing'
import { signUp } from '../signup/signup'
import { createTrip } from '../travel/repository'
import { checkTrip } from '../travel/validate'
import { setHomeCountry } from '../account/account'
import { SHARE_TOKEN_PATTERN, getOwnPassport, getSharedPassport, setSharing } from './repository'

let db: Kysely<Database>
let alice: { id: string; handle: string }
let bob: { id: string; handle: string }
const TODAY = '2026-12-08'

beforeEach(async () => {
  db = await createTestDb()
  const issuer = 'https://id.example.com'
  alice = await signUp(db, { issuer, subject: 'a', handle: 'alice', mode: 'open', isAdmin: false })
  bob = await signUp(db, { issuer, subject: 'b', handle: 'bob', mode: 'open', isAdmin: false })
  const add = (userId: string, start: string, countries: string[], end: string | null = null, notes?: string) =>
    createTrip(db, userId, checkTrip({ countries, placeIds: [], precision: 'day', start, end, notes }))
  await add(alice.id, '2019-06-03', ['IT'], null, 'Gelato every day')
  // Under way on TODAY: the owner sees it; a shared passport doesn't.
  await add(alice.id, '2026-12-01', ['PT'], '2026-12-20')
  await add(alice.id, '2027-04-01', ['JP'])
  await add(bob.id, '2020-01-01', ['BR'])
})
afterEach(async () => {
  await db.destroy()
})

describe('passport sharing', () => {
  it('is off until turned on', async () => {
    const own = await getOwnPassport(db, alice, TODAY)
    expect(own.shareToken).toBeNull()
    expect(own.passport.stamps.map((s) => s.countryCode)).toEqual(['IT', 'PT'])
  })

  it('shares countries and years of finished trips only', async () => {
    const token = (await setSharing(db, alice.id, true))!
    expect(token).toMatch(SHARE_TOKEN_PATTERN)
    const shared = await getSharedPassport(db, token, TODAY)
    expect(shared).toEqual({
      handle: 'alice',
      stamps: [{ key: '0', countryCode: 'IT', dateLabel: '2019', seed: expect.any(Number) }],
      countryCount: 1,
      sinceYear: 2019,
    })
    expect(JSON.stringify(shared)).not.toContain('Gelato')
  })

  it('stops working when turned off or replaced', async () => {
    const first = (await setSharing(db, alice.id, true))!
    const second = (await setSharing(db, alice.id, true))!
    expect(second).not.toBe(first)
    expect(await getSharedPassport(db, first, TODAY)).toBeUndefined()
    expect(await getSharedPassport(db, second, TODAY)).toBeDefined()
    expect(await setSharing(db, alice.id, false)).toBeNull()
    expect(await getSharedPassport(db, second, TODAY)).toBeUndefined()
  })

  it("shows only the link owner's travels, and refuses malformed tokens", async () => {
    const token = (await setSharing(db, bob.id, true))!
    expect((await getSharedPassport(db, token, TODAY))!.stamps.map((s) => s.countryCode)).toEqual(['BR'])
    expect(await getSharedPassport(db, 'nope', TODAY)).toBeUndefined()
    expect(await getSharedPassport(db, `${token}x`, TODAY)).toBeUndefined()
  })
})

describe('home country on the passport', () => {
  it('reads it from the account: no stamp at home, still counted', async () => {
    await setHomeCountry(db, alice.id, 'IT')
    const own = await getOwnPassport(db, alice, TODAY)
    expect(own.passport.stamps.map((s) => s.countryCode)).toEqual(['PT'])
    expect(own.passport.countryCount).toBe(2)
    const shared = await getSharedPassport(db, (await setSharing(db, alice.id, true))!, TODAY)
    expect(shared).toMatchObject({ stamps: [], countryCount: 1, sinceYear: 2019 })
    expect(JSON.stringify(shared)).not.toContain('IT')
  })
})
