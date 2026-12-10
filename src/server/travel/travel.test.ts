import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Kysely } from 'kysely'
import type { Database } from '../db/schema'
import { createTestDb } from '../db/testing'
import { searchPlaces } from '../places/places'
import { signUp } from '../signup/signup'
import {
  createTrip,
  createWish,
  deleteTrip,
  deleteWish,
  listTravel,
  updateTrip,
  updateWishNote,
} from './repository'
import { checkTrip, checkWish, type TripInput } from './validate'

let db: Kysely<Database>
let alice: string
let bob: string

const lisbon = () => searchPlaces('lisbon')[0]!
const porto = () => searchPlaces('porto', { countries: ['PT'] })[0]!
const kyoto = () => searchPlaces('kyoto')[0]!

const tripInput = (over: Partial<TripInput> = {}): TripInput => ({
  title: 'Spring in Portugal',
  countries: [],
  placeIds: [lisbon().id, porto().id],
  precision: 'day',
  start: '2024-05-03',
  end: '2024-05-12',
  notes: 'Tram 28 up to the castle.',
  ...over,
})

beforeEach(async () => {
  db = await createTestDb()
  const issuer = 'https://id.example.com'
  alice = (await signUp(db, { issuer, subject: 'a', handle: 'alice', mode: 'open', isAdmin: false })).id
  bob = (await signUp(db, { issuer, subject: 'b', handle: 'bob', mode: 'open', isAdmin: false })).id
})
afterEach(async () => {
  await db.destroy()
})

describe('checkTrip', () => {
  it('adds the countries of the places and sorts them', () => {
    const t = checkTrip(tripInput({ countries: ['ES'] }))
    expect(t.countries).toEqual(['ES', 'PT'])
    expect(t.places.map((p) => p.name).sort()).toEqual(['Lisbon', 'Porto'])
  })

  it('takes place details from the place list, not the browser', () => {
    const t = checkTrip(tripInput({ placeIds: [lisbon().id] }))
    expect(t.places[0]).toEqual({
      id: lisbon().id,
      name: 'Lisbon',
      countryCode: 'PT',
      latitude: lisbon().latitude,
      longitude: lisbon().longitude,
    })
  })

  it.each([
    [{ countries: [], placeIds: [] }, /at least one country/],
    [{ countries: ['ZZ'] }, /Unknown country/],
    [{ placeIds: [1] }, /not in the place list/],
    [{ start: '2024-05-12', end: '2024-05-03' }, /ends before it starts/],
    [{ notes: 'call +351 912 345 678' }, /^Notes: .*phone/],
    [{ title: 'see https://example.com' }, /^Title: .*links/],
  ])('rejects %j', (over, message) => {
    expect(() => checkTrip(tripInput(over as Partial<TripInput>))).toThrow(message)
  })

  it('stores month precision as the first of the month', () => {
    const t = checkTrip(tripInput({ precision: 'month', start: '2023-12', end: '2024-01' }))
    expect([t.startOn, t.endOn]).toEqual(['2023-12-01', '2024-01-01'])
  })
})

describe('trips', () => {
  it('creates, lists, updates and deletes a trip', async () => {
    const id = await createTrip(db, alice, checkTrip(tripInput()))
    let { trips } = await listTravel(db, alice)
    expect(trips).toEqual([
      {
        id,
        title: 'Spring in Portugal',
        startOn: '2024-05-03',
        endOn: '2024-05-12',
        precision: 'day',
        approximate: false,
        notes: 'Tram 28 up to the castle.',
        countries: ['PT'],
        places: expect.arrayContaining([
          expect.objectContaining({ name: 'Lisbon' }),
          expect.objectContaining({ name: 'Porto' }),
        ]),
      },
    ])

    await updateTrip(db, alice, id, checkTrip(tripInput({ title: '', placeIds: [kyoto().id], notes: '' })))
    ;({ trips } = await listTravel(db, alice))
    expect(trips[0]).toMatchObject({ title: null, notes: null, countries: ['JP'] })
    expect(trips[0]!.places.map((p) => p.name)).toEqual(['Kyoto'])

    await deleteTrip(db, alice, id)
    expect((await listTravel(db, alice)).trips).toEqual([])
    const leftovers = await db.selectFrom('trip_places').selectAll().execute()
    expect(leftovers).toEqual([])
  })

  it('stores a year-only trip as 1 January of each year', async () => {
    await createTrip(db, alice, checkTrip(tripInput({ precision: 'year', start: '2015', end: '2016' })))
    expect((await listTravel(db, alice)).trips[0]).toMatchObject({
      precision: 'year',
      startOn: '2015-01-01',
      endOn: '2016-01-01',
    })
  })

  it('remembers dates that are a guess until they are confirmed', async () => {
    const id = await createTrip(db, alice, checkTrip(tripInput({ precision: 'month', start: '2015-08', approximate: true })))
    expect((await listTravel(db, alice)).trips[0]).toMatchObject({ approximate: true, startOn: '2015-08-01' })

    await updateTrip(db, alice, id, checkTrip(tripInput({ start: '2015-08-14', end: null, approximate: false })))
    expect((await listTravel(db, alice)).trips[0]).toMatchObject({ approximate: false, startOn: '2015-08-14' })
  })

  it("keeps each person's trips to themselves", async () => {
    const id = await createTrip(db, alice, checkTrip(tripInput()))
    expect((await listTravel(db, bob)).trips).toEqual([])
    await expect(updateTrip(db, bob, id, checkTrip(tripInput({ title: 'mine now' })))).rejects.toThrow(
      /does not exist/,
    )
    await expect(deleteTrip(db, bob, id)).rejects.toThrow(/does not exist/)
    expect((await listTravel(db, alice)).trips[0]!.title).toBe('Spring in Portugal')
  })

  it('lists trips newest first', async () => {
    await createTrip(db, alice, checkTrip(tripInput({ start: '2019-01-01', end: null })))
    await createTrip(db, alice, checkTrip(tripInput({ start: '2024-01-01', end: null })))
    const { trips } = await listTravel(db, alice)
    expect(trips.map((t) => t.startOn)).toEqual(['2024-01-01', '2019-01-01'])
  })

  it('goes away with its owner', async () => {
    await createTrip(db, alice, checkTrip(tripInput()))
    await db.deleteFrom('users').where('id', '=', alice).execute()
    expect(await db.selectFrom('trips').selectAll().execute()).toEqual([])
  })
})

describe('wishes', () => {
  it('adds country and place wishes, once each', async () => {
    const country = await createWish(db, alice, checkWish({ countryCode: 'IS', note: 'Northern lights' }))
    const place = await createWish(db, alice, checkWish({ placeId: kyoto().id }))
    const { wishes } = await listTravel(db, alice)
    expect(wishes).toHaveLength(2)
    expect(wishes.find((w) => w.id === country)).toMatchObject({ countryCode: 'IS', place: null, note: 'Northern lights' })
    expect(wishes.find((w) => w.id === place)).toMatchObject({ countryCode: 'JP', place: { name: 'Kyoto' } })

    await expect(createWish(db, alice, checkWish({ countryCode: 'IS' }))).rejects.toThrow(/already on your wish list/)
    await expect(createWish(db, alice, checkWish({ placeId: kyoto().id }))).rejects.toThrow(/already/)
    // A country wish and a wish for a place in it can both exist; so can Bob's.
    await createWish(db, alice, checkWish({ countryCode: 'JP' }))
    await createWish(db, bob, checkWish({ countryCode: 'IS' }))
  })

  it('edits and removes only your own', async () => {
    const id = await createWish(db, alice, checkWish({ countryCode: 'IS' }))
    await expect(updateWishNote(db, bob, id, 'hi')).rejects.toThrow(/does not exist/)
    await expect(deleteWish(db, bob, id)).rejects.toThrow(/does not exist/)
    await updateWishNote(db, alice, id, 'Ring road')
    expect((await listTravel(db, alice)).wishes[0]!.note).toBe('Ring road')
    await deleteWish(db, alice, id)
    expect((await listTravel(db, alice)).wishes).toEqual([])
  })

  it('rejects unknown targets and screened notes', () => {
    expect(() => checkWish({})).toThrow(/Choose a country or a place/)
    expect(() => checkWish({ countryCode: 'ZZ' })).toThrow(/Choose a country/)
    expect(() => checkWish({ placeId: 1 })).toThrow(/not in the place list/)
    expect(() => checkWish({ countryCode: 'IS', note: 'mail me: a@b.is' })).toThrow(/email/)
  })
})
