import { createServerFn } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'
import { z } from 'zod'
import { sharedPassportToday } from '../../lib/passport'
import { requireUser } from '../auth'
import { getDb } from '../db/client'
import { NotFoundError } from '../errors'
import {
  acceptFriendInvite,
  cancelFriendInvite,
  createFriendInvite,
  getFriend,
  listFriends,
  listOpenInvites,
  previewFriendInvite,
  removeFriend,
  setFriendSharing,
  type FriendPage,
  type InvitePreview,
} from '../friends/repository'
import { LIMITS, hit } from '../rate-limit'

const friendId = z.object({ friendId: z.string().max(64) })
const token = z.object({ token: z.string().max(64) })

export const listFriendsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await requireUser()
  const db = await getDb()
  const [friends, invites] = await Promise.all([listFriends(db, user.id), listOpenInvites(db, user.id)])
  return { friends, invites }
})

export const createFriendInviteFn = createServerFn({ method: 'POST' }).handler(async () => {
  const user = await requireUser()
  hit(LIMITS.write, user.id)
  return createFriendInvite(await getDb(), user.id)
})

export const cancelFriendInviteFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await cancelFriendInvite(await getDb(), user.id, data.id)
    return { ok: true }
  })

/** Who made an invite link, before accepting it. Null if it's unknown, used or expired. */
export const previewFriendInviteFn = createServerFn({ method: 'GET' })
  .validator(token)
  .handler(async ({ data }): Promise<InvitePreview | null> => {
    setResponseHeader('X-Robots-Tag', 'noindex, nofollow')
    const user = await requireUser()
    hit(LIMITS.friendInvite, user.id)
    return (await previewFriendInvite(await getDb(), user.id, data.token)) ?? null
  })

export const acceptFriendInviteFn = createServerFn({ method: 'POST' })
  .validator(token)
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.friendInvite, user.id)
    return { friendId: await acceptFriendInvite(await getDb(), user.id, data.token) }
  })

/** A friend's travels as they share them: trips that have ended, as of yesterday in UTC (like a shared passport). */
export const getFriendFn = createServerFn({ method: 'GET' })
  .validator(friendId)
  .handler(async ({ data }): Promise<FriendPage | null> => {
    const user = await requireUser()
    try {
      return await getFriend(await getDb(), user.id, data.friendId, sharedPassportToday())
    } catch (err) {
      if (err instanceof NotFoundError) return null
      throw err
    }
  })

export const setFriendSharingFn = createServerFn({ method: 'POST' })
  .validator(friendId.extend({ cities: z.boolean(), wishes: z.boolean() }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await setFriendSharing(await getDb(), user.id, data.friendId, { cities: data.cities, wishes: data.wishes })
    return { ok: true }
  })

export const removeFriendFn = createServerFn({ method: 'POST' })
  .validator(friendId)
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await removeFriend(await getDb(), user.id, data.friendId)
    return { ok: true }
  })
