/**
 * Trips, wishes and place search. Every function needs a signed-in person
 * with an account and works only on their own data.
 */
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import type { PinPlace, TravelData } from '../../lib/travel'
import { requireUser } from '../auth'
import { LIMITS, hit } from '../rate-limit'
import { getDb } from '../db/client'
import { searchPlaces } from '../places/places'
import {
  createTrip,
  createWish,
  deleteTrip,
  deleteWish,
  listTravel,
  updateTrip,
  updateWishNote,
} from '../travel/repository'
import { checkTrip, checkWish, checkWishNote, tripInputSchema, wishInputSchema } from '../travel/validate'

const idSchema = z.object({ id: z.uuid() })

export const getTravelFn = createServerFn({ method: 'GET' }).handler(async (): Promise<TravelData> => {
  const user = await requireUser()
  return listTravel(await getDb(), user.id)
})

export const createTripFn = createServerFn({ method: 'POST' })
  .validator(tripInputSchema)
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    return { id: await createTrip(await getDb(), user.id, checkTrip(data)) }
  })

export const updateTripFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.uuid(), trip: tripInputSchema }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await updateTrip(await getDb(), user.id, data.id, checkTrip(data.trip))
    return { id: data.id }
  })

export const deleteTripFn = createServerFn({ method: 'POST' })
  .validator(idSchema)
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await deleteTrip(await getDb(), user.id, data.id)
    return { ok: true }
  })

export const createWishFn = createServerFn({ method: 'POST' })
  .validator(wishInputSchema)
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    return { id: await createWish(await getDb(), user.id, checkWish(data)) }
  })

export const updateWishFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.uuid(), note: z.string().max(10000).optional() }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await updateWishNote(await getDb(), user.id, data.id, checkWishNote(data.note))
    return { ok: true }
  })

export const deleteWishFn = createServerFn({ method: 'POST' })
  .validator(idSchema)
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await deleteWish(await getDb(), user.id, data.id)
    return { ok: true }
  })

export interface PlaceOption extends PinPlace {
  region: string
}

export const searchPlacesFn = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      q: z.string().max(100),
      countries: z.array(z.string().max(3)).max(60).optional(),
    }),
  )
  .handler(async ({ data }): Promise<PlaceOption[]> => {
    const user = await requireUser()
    hit(LIMITS.search, user.id)
    return searchPlaces(data.q, { countries: data.countries, limit: 8 })
  })
