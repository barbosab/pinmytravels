import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '../db/schema'
import { createTestDb } from '../db/testing'
import { createInvite, listInvites } from '../invites/repository'
import { setSharing } from '../passport/repository'
import { searchPlaces } from '../places/places'
import { signUp } from '../signup/signup'
import { createTrip, createWish, listTravel } from '../travel/repository'
import { checkTrip, checkWish } from '../travel/validate'
import { deleteAccount, exportAccount, setHomeCountry } from './account'

let db: Kysely<Database>
let alice: string
let bob: string

beforeEach(async () => {
  db = await createTestDb()
  const issuer = 'https://id.example.com'
  alice = (await signUp(db, { issuer, subject: 'a', handle: 'alice', mode: 'invite', isAdmin: true })).id
  const code = await createInvite(db, alice)
  bob = (await signUp(db, { issuer, subject: 'b', handle: 'bob', inviteCode: code, mode: 'invite', isAdmin: false })).id
  await createTrip(
    db,
    alice,
    checkTrip({
      title: 'Spring',
      countries: [],
      placeIds: [searchPlaces('lisbon')[0]!.id],
      precision: 'day',
      start: '2024-05-03',
      end: null,
      notes: 'Tram 28',
    }),
  )
  await createWish(db, alice, checkWish({ countryCode: 'IS', note: 'Aurora' }))
  await createTrip(db, bob, checkTrip({ countries: ['BR'], placeIds: [], precision: 'day', start: '2020-01-01' }))
})
afterEach(async () => {
  await db.destroy()
})

describe('exportAccount', () => {
  it('includes everything you added, and nothing of anyone else', async () => {
    await setSharing(db, alice, true)
    await setHomeCountry(db, alice, 'US')
    const data = await exportAccount(db, alice, new Date('2026-12-09T00:00:00Z'))
    expect(data).toMatchObject({
      format: 'pinmytravels-export',
      version: 1,
      exportedAt: '2026-12-09T00:00:00.000Z',
      account: { handle: 'alice', passportShared: true, homeCountry: 'US' },
      trips: [{ title: 'Spring', notes: 'Tram 28', countries: ['PT'], startOn: '2024-05-03' }],
      wishes: [{ countryCode: 'IS', note: 'Aurora' }],
    })
    expect(data.trips[0]!.places[0]).toMatchObject({ name: 'Lisbon' })
    expect(JSON.stringify(data)).not.toMatch(/BR|bob|share_token|oidc/)
  })
})

describe('setHomeCountry', () => {
  const home = async (id: string) =>
    (await db.selectFrom('users').select('home_country').where('id', '=', id).executeTakeFirstOrThrow()).home_country

  it('sets, changes and clears only your own', async () => {
    await setHomeCountry(db, alice, 'PT')
    await setHomeCountry(db, alice, 'GF')
    expect(await home(alice)).toBe('GF')
    expect(await home(bob)).toBeNull()
    await setHomeCountry(db, alice, null)
    expect(await home(alice)).toBeNull()
  })

  it('refuses codes that are not in the country list', async () => {
    await expect(setHomeCountry(db, alice, 'XX')).rejects.toThrow(/Unknown country/)
    await expect(setHomeCountry(db, alice, 'us')).rejects.toThrow(/Unknown country/)
    expect(await home(alice)).toBeNull()
  })
})

describe('deleteAccount', () => {
  it('needs the handle typed out', async () => {
    await expect(deleteAccount(db, alice, 'bob')).rejects.toThrow(/Type your handle/)
    expect((await listTravel(db, alice)).trips).toHaveLength(1)
  })

  it('removes the account and everything in it, leaving others alone', async () => {
    await deleteAccount(db, alice, ' @Alice ')
    expect(await db.selectFrom('users').select('handle').execute()).toEqual([{ handle: 'bob' }])
    expect(await db.selectFrom('trips').select('user_id').execute()).toEqual([{ user_id: bob }])
    expect(await db.selectFrom('wishes').selectAll().execute()).toEqual([])
    expect(await db.selectFrom('trip_places').selectAll().execute()).toEqual([])
    // The invite Bob used stays, without Alice's id on it.
    const [invite] = await listInvites(db)
    expect(invite).toMatchObject({ created_by: null, used_by_handle: 'bob' })
  })
})
