/**
 * Simple rate limits: a count per key per time window, kept in memory. Enough
 * for one instance; with several, each counts on its own (limits multiply by
 * the number of instances). Limits are generous: they stop scripts, not people.
 */
import { getRequestIP } from '@tanstack/react-start/server'
import { getConfig } from './config/env'
import { TooManyRequestsError } from './errors'

interface Window {
  count: number
  resetAt: number
}

export interface Limit {
  name: string
  max: number
  windowMs: number
}

const MINUTE = 60_000
export const LIMITS = {
  /** Creating, changing or deleting trips, wishes, invites, share links, friends. */
  write: { name: 'write', max: 60, windowMs: MINUTE },
  /** Place search and handle checks while typing. */
  search: { name: 'search', max: 120, windowMs: MINUTE },
  signup: { name: 'signup', max: 10, windowMs: 10 * MINUTE },
  export: { name: 'export', max: 10, windowMs: 60 * MINUTE },
  /** Starting sign-in and the provider's callback, per address. */
  signIn: { name: 'sign-in', max: 60, windowMs: 10 * MINUTE },
  /** Opening and accepting friend invite links, per person. */
  friendInvite: { name: 'friend-invite', max: 30, windowMs: 10 * MINUTE },
  /** Opening shared passports, per address. */
  sharedPassport: { name: 'shared-passport', max: 120, windowMs: MINUTE },
} satisfies Record<string, Limit>

const windows = new Map<string, Window>()
const SWEEP_AT = 10_000

/** Count one request against `limit` for `key`; throws TooManyRequestsError when over. */
export function hit(limit: Limit, key: string, now = Date.now()): void {
  const id = `${limit.name}:${key}`
  let w = windows.get(id)
  if (!w || w.resetAt <= now) {
    if (windows.size >= SWEEP_AT) {
      for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k)
    }
    w = { count: 0, resetAt: now + limit.windowMs }
    windows.set(id, w)
  }
  w.count++
  if (w.count > limit.max) throw new TooManyRequestsError(Math.ceil((w.resetAt - now) / 1000))
}

/**
 * The client's address. Behind a reverse proxy every request comes from the
 * proxy, so with TRUST_PROXY the address the proxy reports
 * (X-Forwarded-For) is used instead.
 */
export function clientAddress(): string {
  return getRequestIP({ xForwardedFor: getConfig().trustProxy }) ?? 'unknown'
}

/** Test hook. */
export function resetRateLimitsForTests(): void {
  windows.clear()
}
