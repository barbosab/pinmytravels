/**
 * Trips and wishes in the database. Every function takes the owner's user id
 * and only ever reads or changes that person's rows.
 */
import type { Kysely } from 'kysely'
import type { TravelData, TripView, WishView } from '../../lib/travel'
import type { Database } from '../db/schema'
import { ConflictError, NotFoundError } from '../errors'
import type { CheckedTrip, CheckedWish } from './validate'

export async function listTravel(db: Kysely<Database>, userId: string): Promise<TravelData> {
  const [trips, countries, places, wishes] = await Promise.all([
    db
      .selectFrom('trips')
      .selectAll()
      .where('user_id', '=', userId)
      .orderBy('start_on', 'desc')
      .orderBy('created_at', 'desc')
      .execute(),
    db
      .selectFrom('trip_countries')
      .innerJoin('trips', 'trips.id', 'trip_countries.trip_id')
      .select(['trip_countries.trip_id', 'trip_countries.country_code'])
      .where('trips.user_id', '=', userId)
      .execute(),
    db
      .selectFrom('trip_places')
      .innerJoin('trips', 'trips.id', 'trip_places.trip_id')
      .selectAll('trip_places')
      .where('trips.user_id', '=', userId)
      .orderBy('trip_places.name')
      .execute(),
    db
      .selectFrom('wishes')
      .selectAll()
      .where('user_id', '=', userId)
      .orderBy('created_at', 'desc')
      .execute(),
  ])

  const tripViews: TripView[] = trips.map((t) => ({
    id: t.id,
    title: t.title,
    startOn: t.start_on,
    endOn: t.end_on,
    precision: t.date_precision,
    approximate: t.dates_approximate,
    notes: t.notes,
    countries: countries.filter((c) => c.trip_id === t.id).map((c) => c.country_code).sort(),
    places: places
      .filter((p) => p.trip_id === t.id)
      .map((p) => ({
        id: p.place_id,
        name: p.name,
        countryCode: p.country_code,
        latitude: p.latitude,
        longitude: p.longitude,
      })),
  }))

  const wishViews: WishView[] = wishes.map((w) => ({
    id: w.id,
    countryCode: w.country_code,
    place:
      w.place_id !== null && w.place_name !== null && w.latitude !== null && w.longitude !== null
        ? {
            id: w.place_id,
            name: w.place_name,
            countryCode: w.country_code,
            latitude: w.latitude,
            longitude: w.longitude,
          }
        : null,
    note: w.note,
  }))

  return { trips: tripViews, wishes: wishViews }
}

async function writeTripDetails(trx: Kysely<Database>, tripId: string, trip: CheckedTrip) {
  await trx.deleteFrom('trip_countries').where('trip_id', '=', tripId).execute()
  await trx.deleteFrom('trip_places').where('trip_id', '=', tripId).execute()
  await trx
    .insertInto('trip_countries')
    .values(trip.countries.map((country_code) => ({ trip_id: tripId, country_code })))
    .execute()
  if (trip.places.length > 0) {
    await trx
      .insertInto('trip_places')
      .values(
        trip.places.map((p) => ({
          trip_id: tripId,
          place_id: p.id,
          name: p.name,
          country_code: p.countryCode,
          latitude: p.latitude,
          longitude: p.longitude,
        })),
      )
      .execute()
  }
}

export async function createTrip(db: Kysely<Database>, userId: string, trip: CheckedTrip): Promise<string> {
  return db.transaction().execute(async (trx) => {
    const { id } = await trx
      .insertInto('trips')
      .values({
        user_id: userId,
        title: trip.title,
        notes: trip.notes,
        date_precision: trip.precision,
        dates_approximate: trip.approximate,
        start_on: trip.startOn,
        end_on: trip.endOn,
      })
      .returning('id')
      .executeTakeFirstOrThrow()
    await writeTripDetails(trx, id, trip)
    return id
  })
}

export async function updateTrip(
  db: Kysely<Database>,
  userId: string,
  tripId: string,
  trip: CheckedTrip,
): Promise<void> {
  await db.transaction().execute(async (trx) => {
    const res = await trx
      .updateTable('trips')
      .set({
        title: trip.title,
        notes: trip.notes,
        date_precision: trip.precision,
        dates_approximate: trip.approximate,
        start_on: trip.startOn,
        end_on: trip.endOn,
        updated_at: new Date(),
      })
      .where('id', '=', tripId)
      .where('user_id', '=', userId)
      .executeTakeFirst()
    if (res.numUpdatedRows === 0n) throw new NotFoundError('That trip does not exist.')
    await writeTripDetails(trx, tripId, trip)
  })
}

export async function deleteTrip(db: Kysely<Database>, userId: string, tripId: string): Promise<void> {
  const res = await db
    .deleteFrom('trips')
    .where('id', '=', tripId)
    .where('user_id', '=', userId)
    .executeTakeFirst()
  if (res.numDeletedRows === 0n) throw new NotFoundError('That trip does not exist.')
}

export async function createWish(db: Kysely<Database>, userId: string, wish: CheckedWish): Promise<string> {
  try {
    const { id } = await db
      .insertInto('wishes')
      .values({
        user_id: userId,
        country_code: wish.countryCode,
        place_id: wish.place?.id ?? null,
        place_name: wish.place?.name ?? null,
        latitude: wish.place?.latitude ?? null,
        longitude: wish.place?.longitude ?? null,
        note: wish.note,
      })
      .returning('id')
      .executeTakeFirstOrThrow()
    return id
  } catch (err) {
    const e = err as { code?: string }
    if (e?.code === '23505') throw new ConflictError("That's already on your wish list.")
    throw err
  }
}

export async function updateWishNote(
  db: Kysely<Database>,
  userId: string,
  wishId: string,
  note: string | null,
): Promise<void> {
  const res = await db
    .updateTable('wishes')
    .set({ note })
    .where('id', '=', wishId)
    .where('user_id', '=', userId)
    .executeTakeFirst()
  if (res.numUpdatedRows === 0n) throw new NotFoundError('That wish does not exist.')
}

export async function deleteWish(db: Kysely<Database>, userId: string, wishId: string): Promise<void> {
  const res = await db
    .deleteFrom('wishes')
    .where('id', '=', wishId)
    .where('user_id', '=', userId)
    .executeTakeFirst()
  if (res.numDeletedRows === 0n) throw new NotFoundError('That wish does not exist.')
}
