import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { resetConfigForTests } from '../config/env'
import {
  buildAuthorizeUrl,
  buildLogoutUrl,
  codeChallengeFor,
  exchangeCode,
  getDiscovery,
  resetOidcCachesForTests,
  verifyIdToken,
} from './oidc'

const ISSUER = 'https://id.example.com/realm'
const discovery = {
  issuer: ISSUER,
  authorization_endpoint: `${ISSUER}/authorize`,
  token_endpoint: `${ISSUER}/token`,
  jwks_uri: `${ISSUER}/jwks`,
  end_session_endpoint: `${ISSUER}/logout`,
}

let jwks: { keys: unknown[] }
let privateKey: CryptoKey
const fetchMock = vi.fn()

function setEnv(extra: Record<string, string> = {}) {
  vi.stubEnv('DATABASE_URL', 'postgres://x')
  vi.stubEnv('OIDC_ISSUER', ISSUER)
  vi.stubEnv('OIDC_CLIENT_ID', 'app')
  vi.stubEnv('PUBLIC_URL', 'https://travels.example.com')
  for (const [k, v] of Object.entries(extra)) vi.stubEnv(k, v)
  resetConfigForTests()
}

beforeEach(async () => {
  const pair = await generateKeyPair('RS256')
  privateKey = pair.privateKey
  jwks = { keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256' }] }
  fetchMock.mockImplementation(async (input: string | URL) => {
    const url = String(input)
    if (url.endsWith('/.well-known/openid-configuration')) return Response.json(discovery)
    if (url === discovery.jwks_uri) return Response.json(jwks)
    if (url === discovery.token_endpoint) return Response.json({ id_token: 'token' })
    return new Response('not found', { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)
  setEnv()
  resetOidcCachesForTests()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

const idToken = (claims: Record<string, unknown>) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(ISSUER)
    .setAudience('app')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey)

describe('oidc', () => {
  it('computes the RFC 7636 example code challenge', () => {
    expect(codeChallengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    )
  })

  it('builds an authorize URL with PKCE and minimal scope', async () => {
    const url = new URL(await buildAuthorizeUrl({ state: 's', nonce: 'n', codeChallenge: 'c' }))
    expect(url.origin + url.pathname).toBe(discovery.authorization_endpoint)
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'app',
      redirect_uri: 'https://travels.example.com/auth/callback',
      scope: 'openid',
      state: 's',
      nonce: 'n',
      code_challenge: 'c',
      code_challenge_method: 'S256',
    })
  })

  it('rejects a provider whose issuer does not match', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ...discovery, issuer: 'https://other' }))
    await expect(getDiscovery()).rejects.toThrow(/issuer mismatch/)
  })

  it('sends no client_secret for a public client', async () => {
    await exchangeCode({ code: 'abc', codeVerifier: 'v' })
    const body = fetchMock.mock.calls.find(([u]) => String(u) === discovery.token_endpoint)![1].body
    expect(body.get('client_secret')).toBeNull()
    expect(body.get('code_verifier')).toBe('v')
  })

  it('sends the client_secret for a confidential client', async () => {
    setEnv({ OIDC_CLIENT_SECRET: 'shh' })
    await exchangeCode({ code: 'abc', codeVerifier: 'v' })
    const body = fetchMock.mock.calls.find(([u]) => String(u) === discovery.token_endpoint)![1].body
    expect(body.get('client_secret')).toBe('shh')
  })

  it('verifies an id_token and returns issuer and subject', async () => {
    const token = await idToken({ sub: 'user-1', nonce: 'n1' })
    await expect(verifyIdToken(token, 'n1')).resolves.toEqual({ issuer: ISSUER, subject: 'user-1' })
  })

  it('rejects a wrong nonce', async () => {
    const token = await idToken({ sub: 'user-1', nonce: 'other' })
    await expect(verifyIdToken(token, 'n1')).rejects.toThrow(/nonce/)
  })

  it('logs out through the end-session endpoint', async () => {
    const url = new URL(await buildLogoutUrl('tok'))
    expect(url.searchParams.get('id_token_hint')).toBe('tok')
    expect(url.searchParams.get('post_logout_redirect_uri')).toBe('https://travels.example.com/')
  })

  it('falls back to the home page without an end-session endpoint', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ...discovery, end_session_endpoint: undefined }))
    expect(await buildLogoutUrl()).toBe('https://travels.example.com/')
  })
})
