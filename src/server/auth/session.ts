/**
 * The session: a sealed cookie (encrypted and signed with SESSION_SECRET,
 * HTTP-only). Identity always comes from here on the server, never from
 * anything the browser sends in a request body.
 */
import { deleteCookie, getCookie, getRequest, setCookie } from '@tanstack/react-start/server'
import { defaults as ironDefaults, seal, unseal } from 'iron-webcrypto'
import { getConfig } from '../config/env'

export const SESSION_COOKIE = 'pmt_session'
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14 // 14 days from sign-in
const MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000

export interface SessionData {
  /** Set once the person has an account. */
  userId?: string
  /** Who the provider says signed in. Set from sign-in on, including before sign-up. */
  issuer?: string
  subject?: string
  /** Kept only as the hint for the provider's logout. */
  idToken?: string
  /** Sign-in handshake, cleared by the callback. */
  oauthState?: string
  oauthNonce?: string
  oauthVerifier?: string
  returnTo?: string
}

interface Sealed {
  id: string
  createdAt: number
  data: SessionData
}

export interface Session {
  readonly data: Readonly<SessionData>
  update(patch: Partial<SessionData>): Promise<void>
  clear(): Promise<void>
}

const empty = (): Sealed => ({ id: '', createdAt: 0, data: {} })

function cookieOptions() {
  return { httpOnly: true, secure: getConfig().secureCookies, sameSite: 'lax' as const, path: '/' }
}

function isSealed(v: unknown): v is Sealed {
  if (!v || typeof v !== 'object') return false
  const s = v as Record<string, unknown>
  return typeof s.id === 'string' && !!s.id && typeof s.createdAt === 'number' && !!s.data
}

async function read(): Promise<Sealed> {
  const raw = getCookie(SESSION_COOKIE)
  if (!raw) return empty()
  try {
    const value = await unseal(raw, getConfig().sessionSecret, { ...ironDefaults, ttl: MAX_AGE_MS })
    if (!isSealed(value) || Date.now() - value.createdAt > MAX_AGE_MS) return empty()
    return value
  } catch {
    return empty()
  }
}

async function write(s: Sealed): Promise<void> {
  const sealed = await seal(s, getConfig().sessionSecret, { ...ironDefaults, ttl: MAX_AGE_MS })
  setCookie(SESSION_COOKIE, sealed, { ...cookieOptions(), expires: new Date(s.createdAt + MAX_AGE_MS) })
}

function handle(initial: Sealed): Session {
  let state = initial
  return {
    get data() {
      return state.data
    },
    async update(patch) {
      if (!state.id) state = { id: crypto.randomUUID(), createdAt: Date.now(), data: {} }
      state = { ...state, data: { ...state.data, ...patch } }
      await write(state)
    },
    async clear() {
      state = empty()
      deleteCookie(SESSION_COOKIE, cookieOptions())
    },
  }
}

// One handle per request, so a write is visible to later reads in the same request.
const handles = new WeakMap<Request, Promise<Session>>()

export function getSession(): Promise<Session> {
  const request = getRequest()
  let h = handles.get(request)
  if (!h) {
    h = read().then(handle)
    handles.set(request, h)
  }
  return h
}
