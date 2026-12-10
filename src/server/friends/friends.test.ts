import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Kysely } from 'kysely'
import { MAX_OPEN_INVITES } from '../../lib/friends'
import { deleteAccount, exportAccount, setHomeCountry } from '../account/account'
import type { Database } from '../db/schema'
import { createTestDb } from '../db/testing'
import { searchPlaces } from '../places/places'
import { signUp } from '../signup/signup'
import { createTrip, createWish } from '../travel/repository'
import { checkTrip, checkWish } from '../travel/validate'
import {
  FRIEND_TOKEN_PATTERN,
  acceptFriendInvite,
  cancelFriendInvite,
  createFriendInvite,
  getFriend,
  listFriends,
  listOpenInvites,
  previewFriendInvite,
  removeFriend,
  setFriendSharing,
} from './repository'

let db: Kysely<Database>
let alice: string
let bob: string
let carol: string
const TODAY = '2026-12-08'
const NOW = new Date('2026-12-09T12:00:00Z')

beforeEach(async () => {
  db = await createTestDb()
  const issuer = 'https://id.example.com'
  const user = (subject: string, handle: string) =>
    signUp(db, { issuer, subject, handle, mode: 'open', isAdmin: false }).then((u) => u.id)
  alice = await user('a', 'alice')
  bob = await user('b', 'bob')
  carol = await user('c', 'carol')
})
afterEach(async () => {
  await db.destroy()
})

async function befriend(inviter: string, invitee: string) {
  const { token } = await createFriendInvite(db, inviter, NOW)
  await acceptFriendInvite(db, invitee, token, NOW)
}

describe('friend invites', () => {
  it('makes a friendship for both people and is used up', async () => {
    const { token, expiresAt } = await createFriendInvite(db, alice, NOW)
    expect(token).toMatch(FRIEND_TOKEN_PATTERN)
    expect(expiresAt).toBe('2026-12-16T12:00:00.000Z')
    expect(await previewFriendInvite(db, bob, token, NOW)).toEqual({
      inviter: { id: alice, handle: 'alice' },
      status: 'ready',
    })
    expect(await acceptFriendInvite(db, bob, token, NOW)).toBe(alice)
    expect((await listFriends(db, alice)).map((f) => f.handle)).toEqual(['bob'])
    expect((await listFriends(db, bob)).map((f) => f.handle)).toEqual(['alice'])
    // Single use: Carol can't use the same link.
    expect(await previewFriendInvite(db, carol, token, NOW)).toBeUndefined()
    await expect(acceptFriendInvite(db, carol, token, NOW)).rejects.toThrow(/expired or was already used/)
    expect(await listOpenInvites(db, alice, NOW)).toEqual([])
  })

  it('stores only a hash of the secret', async () => {
    const { token } = await createFriendInvite(db, alice, NOW)
    const rows = await db.selectFrom('friend_invites').selectAll().execute()
    expect(JSON.stringify(rows)).not.toContain(token)
  })

  it('expires after a week', async () => {
    const { token } = await createFriendInvite(db, alice, NOW)
    const later = new Date('2026-12-16T12:00:01Z')
    expect(await previewFriendInvite(db, bob, token, later)).toBeUndefined()
    await expect(acceptFriendInvite(db, bob, token, later)).rejects.toThrow(/expired/)
    expect(await listOpenInvites(db, alice, later)).toEqual([])
  })

  it("can't be accepted by its maker or by someone who's already a friend", async () => {
    const { token } = await createFriendInvite(db, alice, NOW)
    expect((await previewFriendInvite(db, alice, token, NOW))?.status).toBe('own')
    await expect(acceptFriendInvite(db, alice, token, NOW)).rejects.toThrow(/your own invite/)
    await befriend(alice, bob)
    expect((await previewFriendInvite(db, bob, token, NOW))?.status).toBe('friends')
    await expect(acceptFriendInvite(db, bob, token, NOW)).rejects.toThrow(/already friends/)
    // Still usable by someone else.
    await acceptFriendInvite(db, carol, token, NOW)
  })

  it('refuses malformed tokens', async () => {
    expect(await previewFriendInvite(db, bob, 'nope', NOW)).toBeUndefined()
    await expect(acceptFriendInvite(db, bob, 'x'.repeat(22), NOW)).rejects.toThrow(/expired/)
  })

  it(`allows ${MAX_OPEN_INVITES} open links at a time, and can be cancelled`, async () => {
    for (let i = 0; i < MAX_OPEN_INVITES; i++) await createFriendInvite(db, alice, NOW)
    await expect(createFriendInvite(db, alice, NOW)).rejects.toThrow(/invite links waiting/)
    const [first] = await listOpenInvites(db, alice, NOW)
    // Someone else can't cancel it.
    await cancelFriendInvite(db, bob, first!.id)
    expect(await listOpenInvites(db, alice, NOW)).toHaveLength(MAX_OPEN_INVITES)
    await cancelFriendInvite(db, alice, first!.id)
    await createFriendInvite(db, alice, NOW)
    // Expired links stop counting.
    await createFriendInvite(db, alice, new Date('2026-12-30T00:00:00Z'))
  })
})

describe('what a friend sees', () => {
  const kyoto = () => searchPlaces('kyoto')[0]!
  const rome = () => searchPlaces('rome', { countries: ['IT'] })[0]!

  beforeEach(async () => {
    const trip = (userId: string, start: string, end: string | null, placeIds: number[], countries: string[] = []) =>
      createTrip(
        db,
        userId,
        checkTrip({ title: 'Secret title', countries, placeIds, precision: 'day', start, end, notes: 'Private notes' }),
      )
    await trip(alice, '2019-06-03', '2019-06-10', [rome().id])
    await trip(alice, '2023-04-01', '2023-04-09', [kyoto().id])
    // Under way and still to come: never shown to a friend.
    await trip(alice, '2026-12-01', '2026-12-20', [], ['PT'])
    await trip(alice, '2027-04-01', null, [], ['BR'])
    await trip(alice, '2018-01-01', '2018-01-05', [], ['US'])
    await setHomeCountry(db, alice, 'US')
    await createWish(db, alice, checkWish({ countryCode: 'IS', note: 'Northern lights' }))
    await befriend(alice, bob)
  })

  it('shows countries and years of finished trips only, without the home country', async () => {
    const page = await getFriend(db, bob, alice, TODAY)
    expect(page.friend).toEqual({
      id: alice,
      handle: 'alice',
      countries: [
        { code: 'IT', years: [2019] },
        { code: 'JP', years: [2023] },
      ],
      places: null,
      wishes: null,
    })
    expect(page.yourSharing).toEqual({ cities: false, wishes: false })
    const json = JSON.stringify(page)
    for (const secret of ['Secret title', 'Private notes', 'Northern lights', '2019-06-03', 'PT', 'BR', 'US']) {
      expect(json).not.toContain(secret)
    }
  })

  it('adds cities and the wish list only when the owner turns them on for that friend', async () => {
    await setFriendSharing(db, alice, bob, { cities: true, wishes: true })
    const page = await getFriend(db, bob, alice, TODAY)
    expect(page.friend.places?.map((p) => p.name).sort()).toEqual([kyoto().name, rome().name].sort())
    expect(page.friend.wishes).toEqual({ countries: ['IS'], places: [] })
    expect(JSON.stringify(page)).not.toContain('Northern lights')
    // Alice's own page shows what she shares with Bob; Bob still shares nothing.
    const hers = await getFriend(db, alice, bob, TODAY)
    expect(hers.yourSharing).toEqual({ cities: true, wishes: true })
    expect(hers.friend.places).toBeNull()
  })

  it('is only for friends', async () => {
    await expect(getFriend(db, carol, alice, TODAY)).rejects.toThrow(/Not found/)
    await expect(getFriend(db, bob, 'not-a-uuid', TODAY)).rejects.toThrow(/Not found/)
    await expect(setFriendSharing(db, carol, alice, { cities: true, wishes: true })).rejects.toThrow(/Not found/)
  })

  it('ends for both people when either removes the other', async () => {
    await removeFriend(db, bob, alice)
    expect(await listFriends(db, alice)).toEqual([])
    expect(await listFriends(db, bob)).toEqual([])
    await expect(getFriend(db, alice, bob, TODAY)).rejects.toThrow(/Not found/)
  })

  it('is in the export and goes away with the account', async () => {
    await setFriendSharing(db, alice, bob, { cities: true, wishes: false })
    const exported = await exportAccount(db, alice, NOW)
    expect(exported.friends).toEqual([
      { handle: 'bob', since: expect.any(String), youShareCities: true, youShareWishes: false },
    ])
    await createFriendInvite(db, alice, NOW)
    await deleteAccount(db, alice, 'alice')
    expect(await listFriends(db, bob)).toEqual([])
    expect(await db.selectFrom('friendships').selectAll().execute()).toEqual([])
    expect(await db.selectFrom('friend_invites').selectAll().execute()).toEqual([])
  })
})
