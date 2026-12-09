/**
 * Sign-in, sign-up and sign-out. These functions own every session change and
 * return URLs to redirect to; the routes do the redirecting.
 */
import { getRequestUrl } from '@tanstack/react-start/server'
import type { Viewer } from '../../lib/types'
import { getConfig } from '../config/env'
import { getDb } from '../db/client'
import { UnauthorizedError } from '../errors'
import { findUserById, findUserByIdentity } from '../users/repository'
import { safeDestination } from './destination'
import {
  buildAuthorizeUrl,
  buildLogoutUrl,
  codeChallengeFor,
  exchangeCode,
  generateCodeVerifier,
  generateNonce,
  generateState,
  verifyIdToken,
} from './oidc'
import { getSession } from './session'

export function isAdminSubject(subject: string | undefined): boolean {
  return !!subject && getConfig().adminSubjects.includes(subject)
}

export async function beginLogin(returnTo?: string): Promise<string> {
  const session = await getSession()
  const state = generateState()
  const nonce = generateNonce()
  const verifier = generateCodeVerifier()
  await session.update({
    oauthState: state,
    oauthNonce: nonce,
    oauthVerifier: verifier,
    returnTo: safeDestination(returnTo),
  })
  return buildAuthorizeUrl({ state, nonce, codeChallenge: codeChallengeFor(verifier) })
}

export async function completeCallback(): Promise<string> {
  const session = await getSession()
  const url = getRequestUrl()

  const error = url.searchParams.get('error')
  if (error) {
    const description = url.searchParams.get('error_description') ?? ''
    throw new UnauthorizedError(`Sign-in failed: ${error}. ${description}`.trim())
  }
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const { oauthState, oauthNonce, oauthVerifier, returnTo } = session.data
  if (!code || !state || !oauthState || state !== oauthState || !oauthNonce || !oauthVerifier) {
    throw new UnauthorizedError('Sign-in expired or was interrupted. Please try again.')
  }

  const tokens = await exchangeCode({ code, codeVerifier: oauthVerifier })
  const identity = await verifyIdToken(tokens.id_token, oauthNonce)
  const user = await findUserByIdentity(await getDb(), identity.issuer, identity.subject)

  // Start a clean session: drops the handshake values.
  await session.clear()
  const signedIn = { issuer: identity.issuer, subject: identity.subject, idToken: tokens.id_token }
  const next = safeDestination(returnTo)
  if (user) {
    await session.update({ ...signedIn, userId: user.id })
    return next
  }
  // No account yet. Keep an invite link's code by sending its URL to sign-up.
  await session.update({ ...signedIn, returnTo: next })
  return next.startsWith('/signup') ? next : '/signup'
}

export async function logout(): Promise<string> {
  const session = await getSession()
  const { idToken } = session.data
  await session.clear()
  return buildLogoutUrl(idToken)
}

/** The signed-in provider identity, or throws. For sign-up, before an account exists. */
export async function requireIdentity(): Promise<{ issuer: string; subject: string }> {
  const { issuer, subject } = (await getSession()).data
  if (!issuer || !subject) throw new UnauthorizedError()
  return { issuer, subject }
}

/** After sign-up: mark the session as having an account. Returns where to go next. */
export async function setSessionUser(userId: string): Promise<string> {
  const session = await getSession()
  const next = safeDestination(session.data.returnTo)
  await session.update({ userId, returnTo: undefined })
  return next.startsWith('/signup') ? '/' : next
}

export async function getViewer(): Promise<Viewer> {
  const session = await getSession()
  const { userId, subject } = session.data
  if (!userId) return { authenticated: Boolean(subject), user: null }
  const user = await findUserById(await getDb(), userId)
  if (!user) {
    await session.clear()
    return { authenticated: false, user: null }
  }
  return {
    authenticated: true,
    user: {
      id: user.id,
      handle: user.handle,
      isAdmin: isAdminSubject(user.oidc_subject),
      homeCountry: user.home_country,
    },
  }
}

export async function requireUser(): Promise<NonNullable<Viewer['user']>> {
  const { user } = await getViewer()
  if (!user) throw new UnauthorizedError()
  return user
}
