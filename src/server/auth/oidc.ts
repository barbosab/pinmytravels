/**
 * OpenID Connect sign-in against any standards-compliant provider:
 * Authorization Code flow with PKCE, endpoints from the issuer's discovery
 * document, id_token verified against the provider's keys with `jose`.
 *
 * Works with confidential clients (OIDC_CLIENT_SECRET set) and public clients
 * (no secret; PKCE protects the code exchange). Only the `sub` claim is used.
 */
import { createHash, randomBytes } from 'node:crypto'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { getConfig } from '../config/env'

const random = (bytes: number) => randomBytes(bytes).toString('base64url')

export const generateState = () => random(16)
export const generateNonce = () => random(16)
export const generateCodeVerifier = () => random(32)

export function codeChallengeFor(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url')
}

export interface DiscoveryDocument {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  jwks_uri: string
  end_session_endpoint?: string
}

const DISCOVERY_TTL_MS = 60 * 60 * 1000
const discoveryCache = new Map<string, { doc: DiscoveryDocument; fetchedAt: number }>()
const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>()

const trimSlash = (url: string) => url.replace(/\/+$/, '')

/**
 * The provider's discovery document, cached for an hour. Its `issuer` must
 * match OIDC_ISSUER (ignoring a trailing slash), so a wrong URL fails here
 * with a clear message.
 */
export async function getDiscovery(): Promise<DiscoveryDocument> {
  const { issuer } = getConfig().oidc
  const cached = discoveryCache.get(issuer)
  if (cached && Date.now() - cached.fetchedAt < DISCOVERY_TTL_MS) return cached.doc

  const url = `${trimSlash(issuer)}/.well-known/openid-configuration`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`OIDC discovery failed (${res.status}) at ${url}`)
  const doc = (await res.json()) as DiscoveryDocument
  for (const key of ['issuer', 'authorization_endpoint', 'token_endpoint', 'jwks_uri'] as const) {
    if (typeof doc[key] !== 'string' || !doc[key]) {
      throw new Error(`OIDC discovery document at ${url} has no ${key}.`)
    }
  }
  if (trimSlash(doc.issuer) !== trimSlash(issuer)) {
    throw new Error(`OIDC issuer mismatch: OIDC_ISSUER is ${issuer}, provider says ${doc.issuer}.`)
  }
  discoveryCache.set(issuer, { doc, fetchedAt: Date.now() })
  return doc
}

export async function buildAuthorizeUrl(input: {
  state: string
  nonce: string
  codeChallenge: string
}): Promise<string> {
  const { oidc } = getConfig()
  const { authorization_endpoint } = await getDiscovery()
  const url = new URL(authorization_endpoint)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', oidc.clientId)
  url.searchParams.set('redirect_uri', oidc.callbackUrl)
  url.searchParams.set('scope', oidc.scopes)
  url.searchParams.set('state', input.state)
  url.searchParams.set('nonce', input.nonce)
  url.searchParams.set('code_challenge', input.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

export async function exchangeCode(input: {
  code: string
  codeVerifier: string
}): Promise<{ id_token: string }> {
  const { oidc } = getConfig()
  const { token_endpoint } = await getDiscovery()
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: oidc.clientId,
    code: input.code,
    redirect_uri: oidc.callbackUrl,
    code_verifier: input.codeVerifier,
  })
  if (oidc.clientSecret) body.set('client_secret', oidc.clientSecret)

  const res = await fetch(token_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body,
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`OIDC token exchange failed (${res.status}): ${detail.slice(0, 500)}`)
  }
  const tokens = (await res.json()) as { id_token?: string }
  if (!tokens.id_token) throw new Error('OIDC token response has no id_token.')
  return { id_token: tokens.id_token }
}

export interface VerifiedIdentity {
  issuer: string
  subject: string
}

/** Check an id_token's signature, issuer, audience, expiry and nonce. */
export async function verifyIdToken(idToken: string, nonce: string): Promise<VerifiedIdentity> {
  const { oidc } = getConfig()
  const { issuer, jwks_uri } = await getDiscovery()
  let jwks = jwksCache.get(jwks_uri)
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwks_uri))
    jwksCache.set(jwks_uri, jwks)
  }
  const { payload } = await jwtVerify(idToken, jwks, { issuer, audience: oidc.clientId })
  if (payload.nonce !== nonce) throw new Error('OIDC id_token nonce mismatch.')
  if (!payload.sub) throw new Error('OIDC id_token has no subject.')
  return { issuer: trimSlash(issuer), subject: payload.sub }
}

/**
 * Where to send the browser after our session is cleared: the provider's
 * end-session endpoint when it has one, so its session ends too.
 */
export async function buildLogoutUrl(idToken?: string): Promise<string> {
  const { oidc } = getConfig()
  const { end_session_endpoint } = await getDiscovery()
  if (!end_session_endpoint) return oidc.logoutReturnUrl
  const url = new URL(end_session_endpoint)
  url.searchParams.set('client_id', oidc.clientId)
  url.searchParams.set('post_logout_redirect_uri', oidc.logoutReturnUrl)
  if (idToken) url.searchParams.set('id_token_hint', idToken)
  return url.toString()
}

/** Test hook. */
export function resetOidcCachesForTests(): void {
  discoveryCache.clear()
  jwksCache.clear()
}
