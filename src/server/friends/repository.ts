/**
 * Travel friends in the database. A friendship starts only from a one-time
 * invite link (128 random bits) that its maker hands over outside the app:
 * there is no search, directory or "add by handle", so nobody can reach a
 * stranger. Either friend can end it at any time, for both at once.
 *
 * Only a hash of each invite's secret is stored, so the link is shown once,
 * when it is made.
 */
import { createHash, randomBytes } from 'node:crypto'
import type { Kysely } from 'kysely'
import {
  INVITE_DAYS,
  MAX_FRIENDS,
  MAX_OPEN_INVITES,
  shareableTravels,
  type FriendTravels,
  type ShareSettings,
} from '../../lib/friends'
import type { Database } from '../db/schema'
import { ConflictError, NotFoundError, ValidationError } from '../errors'
import { listTravel } from '../travel/repository'

export const FRIEND_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function hashFriendToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url')
}

export interface OpenInvite {
  /** The secret's hash: names the invite without being the link. */
  id: string
  createdAt: string
  expiresAt: string
}

/** Make a new invite link's secret. Returns it with when it expires; it can't be read back later. */
export async function createFriendInvite(
  db: Kysely<Database>,
  userId: string,
  now = new Date(),
): Promise<{ token: string; expiresAt: string }> {
  await db.deleteFrom('friend_invites').where('created_by', '=', userId).where('expires_at', '<=', now).execute()
  const open = await db
    .selectFrom('friend_invites')
    .select((eb) => eb.fn.countAll<string>().as('n'))
    .where('created_by', '=', userId)
    .executeTakeFirstOrThrow()
  if (Number(open.n) >= MAX_OPEN_INVITES) {
    throw new ConflictError(
      `You have ${MAX_OPEN_INVITES} invite links waiting. Cancel one, or wait for one to be used or expire.`,
    )
  }
  const token = randomBytes(16).toString('base64url')
  const expiresAt = new Date(now.getTime() + INVITE_DAYS * 24 * 60 * 60 * 1000)
  await db
    .insertInto('friend_invites')
    .values({ token_hash: hashFriendToken(token), created_by: userId, expires_at: expiresAt })
    .execute()
  return { token, expiresAt: expiresAt.toISOString() }
}

export async function listOpenInvites(db: Kysely<Database>, userId: string, now = new Date()): Promise<OpenInvite[]> {
  const rows = await db
    .selectFrom('friend_invites')
    .select(['token_hash', 'created_at', 'expires_at'])
    .where('created_by', '=', userId)
    .where('expires_at', '>', now)
    .orderBy('created_at', 'desc')
    .execute()
  return rows.map((r) => ({
    id: r.token_hash,
    createdAt: r.created_at.toISOString(),
    expiresAt: r.expires_at.toISOString(),
  }))
}

export async function cancelFriendInvite(db: Kysely<Database>, userId: string, id: string): Promise<void> {
  await db.deleteFrom('friend_invites').where('created_by', '=', userId).where('token_hash', '=', id).execute()
}

export interface InvitePreview {
  inviter: { id: string; handle: string }
  /** 'own': your own link. 'friends': you're already friends. */
  status: 'ready' | 'own' | 'friends'
}

/** Who made an invite link, for the page that asks whether to accept. Undefined if it's unknown, used or expired. */
export async function previewFriendInvite(
  db: Kysely<Database>,
  userId: string,
  token: string,
  now = new Date(),
): Promise<InvitePreview | undefined> {
  if (!FRIEND_TOKEN_PATTERN.test(token)) return undefined
  const inviter = await db
    .selectFrom('friend_invites')
    .innerJoin('users', 'users.id', 'friend_invites.created_by')
    .select(['users.id', 'users.handle'])
    .where('friend_invites.token_hash', '=', hashFriendToken(token))
    .where('friend_invites.expires_at', '>', now)
    .executeTakeFirst()
  if (!inviter) return undefined
  if (inviter.id === userId) return { inviter, status: 'own' }
  return { inviter, status: (await areFriends(db, userId, inviter.id)) ? 'friends' : 'ready' }
}

async function areFriends(db: Kysely<Database>, userId: string, otherId: string): Promise<boolean> {
  const row = await db
    .selectFrom('friendships')
    .select('user_id')
    .where('user_id', '=', userId)
    .where('friend_id', '=', otherId)
    .executeTakeFirst()
  return Boolean(row)
}

async function friendCount(db: Kysely<Database>, userId: string): Promise<number> {
  const row = await db
    .selectFrom('friendships')
    .select((eb) => eb.fn.countAll<string>().as('n'))
    .where('user_id', '=', userId)
    .executeTakeFirstOrThrow()
  return Number(row.n)
}

const GONE = 'This invite link has expired or was already used. Ask for a new one.'

/** Accept an invite link: the link is used up and both people become friends. Returns the inviter's id. */
export async function acceptFriendInvite(
  db: Kysely<Database>,
  userId: string,
  token: string,
  now = new Date(),
): Promise<string> {
  if (!FRIEND_TOKEN_PATTERN.test(token)) throw new NotFoundError(GONE)
  return db.transaction().execute(async (tx) => {
    const invite = await tx
      .selectFrom('friend_invites')
      .select(['token_hash', 'created_by'])
      .where('token_hash', '=', hashFriendToken(token))
      .where('expires_at', '>', now)
      .forUpdate()
      .executeTakeFirst()
    if (!invite) throw new NotFoundError(GONE)
    const inviterId = invite.created_by
    if (inviterId === userId) throw new ValidationError("That's your own invite link. Send it to a friend to open.")
    if (await areFriends(tx, userId, inviterId)) throw new ConflictError("You're already friends.")
    if ((await friendCount(tx, userId)) >= MAX_FRIENDS) {
      throw new ConflictError(`You have ${MAX_FRIENDS} friends, the most there can be. Remove one to add another.`)
    }
    if ((await friendCount(tx, inviterId)) >= MAX_FRIENDS) {
      throw new ConflictError("The person who invited you can't add more friends right now.")
    }
    await tx.deleteFrom('friend_invites').where('token_hash', '=', invite.token_hash).execute()
    await tx
      .insertInto('friendships')
      .values([
        { user_id: userId, friend_id: inviterId },
        { user_id: inviterId, friend_id: userId },
      ])
      .execute()
    return inviterId
  })
}

export interface FriendListItem {
  id: string
  handle: string
  since: string
}

export async function listFriends(db: Kysely<Database>, userId: string): Promise<FriendListItem[]> {
  const rows = await db
    .selectFrom('friendships')
    .innerJoin('users', 'users.id', 'friendships.friend_id')
    .select(['users.id', 'users.handle', 'friendships.created_at'])
    .where('friendships.user_id', '=', userId)
    .orderBy('users.handle')
    .execute()
  return rows.map((r) => ({ id: r.id, handle: r.handle, since: r.created_at.toISOString() }))
}

export interface FriendPage {
  friend: FriendTravels
  since: string
  /** What you show this friend. */
  yourSharing: ShareSettings
}

/**
 * A friend's travels as they share them with you, or NotFoundError if you
 * aren't friends (the same answer as for nobody at all).
 */
export async function getFriend(
  db: Kysely<Database>,
  userId: string,
  friendId: string,
  today: string,
): Promise<FriendPage> {
  if (!UUID.test(friendId)) throw new NotFoundError()
  const [theirs, yours] = await Promise.all([
    db
      .selectFrom('friendships')
      .innerJoin('users', 'users.id', 'friendships.user_id')
      .select([
        'users.handle',
        'users.home_country',
        'friendships.shares_cities',
        'friendships.shares_wishes',
        'friendships.created_at',
      ])
      .where('friendships.user_id', '=', friendId)
      .where('friendships.friend_id', '=', userId)
      .executeTakeFirst(),
    db
      .selectFrom('friendships')
      .select(['shares_cities', 'shares_wishes'])
      .where('user_id', '=', userId)
      .where('friend_id', '=', friendId)
      .executeTakeFirst(),
  ])
  if (!theirs || !yours) throw new NotFoundError()
  const travels = shareableTravels(await listTravel(db, friendId), {
    today,
    mode: 'friend',
    home: theirs.home_country,
    cities: theirs.shares_cities,
    wishes: theirs.shares_wishes,
  })
  return {
    friend: { id: friendId, handle: theirs.handle, ...travels },
    since: theirs.created_at.toISOString(),
    yourSharing: { cities: yours.shares_cities, wishes: yours.shares_wishes },
  }
}

/** Choose whether a friend sees your cities and wish list. */
export async function setFriendSharing(
  db: Kysely<Database>,
  userId: string,
  friendId: string,
  settings: ShareSettings,
): Promise<void> {
  if (!UUID.test(friendId)) throw new NotFoundError()
  const res = await db
    .updateTable('friendships')
    .set({ shares_cities: settings.cities, shares_wishes: settings.wishes })
    .where('user_id', '=', userId)
    .where('friend_id', '=', friendId)
    .executeTakeFirst()
  if (res.numUpdatedRows === 0n) throw new NotFoundError()
}

/** End a friendship, for both people at once. */
export async function removeFriend(db: Kysely<Database>, userId: string, friendId: string): Promise<void> {
  if (!UUID.test(friendId)) return
  await db
    .deleteFrom('friendships')
    .where((eb) =>
      eb.or([
        eb.and([eb('user_id', '=', userId), eb('friend_id', '=', friendId)]),
        eb.and([eb('user_id', '=', friendId), eb('friend_id', '=', userId)]),
      ]),
    )
    .execute()
}

/** For the account export: who you're friends with and what you show each of them. */
export async function exportFriends(db: Kysely<Database>, userId: string) {
  const rows = await db
    .selectFrom('friendships')
    .innerJoin('users', 'users.id', 'friendships.friend_id')
    .select(['users.handle', 'friendships.shares_cities', 'friendships.shares_wishes', 'friendships.created_at'])
    .where('friendships.user_id', '=', userId)
    .orderBy('users.handle')
    .execute()
  return rows.map((r) => ({
    handle: r.handle,
    since: r.created_at.toISOString(),
    youShareCities: r.shares_cities,
    youShareWishes: r.shares_wishes,
  }))
}
