import { describe, expect, it } from 'vitest'
import { ConfigError, parseConfig } from './env'

const base = {
  DATABASE_URL: 'postgres://u:p@db/app',
  OIDC_ISSUER: 'https://id.example.com/',
  OIDC_CLIENT_ID: 'app',
}
const secret = 'x'.repeat(32)

describe('parseConfig', () => {
  it('fills in safe development defaults', () => {
    const c = parseConfig(base)
    expect(c.publicUrl).toBe('http://localhost:3000')
    expect(c.secureCookies).toBe(false)
    expect(c.signupMode).toBe('invite')
    expect(c.oidc.scopes).toBe('openid')
    expect(c.oidc.clientSecret).toBeUndefined()
    expect(c.oidc.callbackUrl).toBe('http://localhost:3000/auth/callback')
    expect(c.migrateOnStart).toBe(false)
    expect(c.trustProxy).toBe(false)
  })

  it('reads a production configuration', () => {
    const c = parseConfig({
      ...base,
      NODE_ENV: 'production',
      PUBLIC_URL: 'https://travels.example.com/',
      SESSION_SECRET: secret,
      OIDC_CLIENT_SECRET: 's3cret',
      OIDC_SCOPES: 'profile',
      SIGNUP_MODE: 'open',
      ADMIN_SUBJECTS: ' a , b ,',
      MIGRATE_ON_START: 'true',
      TRUST_PROXY: 'true',
    })
    expect(c.publicUrl).toBe('https://travels.example.com')
    expect(c.secureCookies).toBe(true)
    expect(c.oidc.scopes).toBe('openid profile')
    expect(c.signupMode).toBe('open')
    expect(c.adminSubjects).toEqual(['a', 'b'])
    expect(c.migrateOnStart).toBe(true)
    expect(c.trustProxy).toBe(true)
  })

  it('requires PUBLIC_URL and SESSION_SECRET in production', () => {
    expect(() => parseConfig({ ...base, NODE_ENV: 'production' })).toThrow(
      /PUBLIC_URL is required[\s\S]*SESSION_SECRET must be at least 32/,
    )
  })

  it('rejects a short SESSION_SECRET even in development', () => {
    expect(() => parseConfig({ ...base, SESSION_SECRET: 'short' })).toThrow(ConfigError)
  })

  it('lists every missing variable and treats empty as unset', () => {
    expect(() => parseConfig({ DATABASE_URL: '', OIDC_ISSUER: 'not a url' })).toThrow(
      /DATABASE_URL is required[\s\S]*OIDC_ISSUER[\s\S]*OIDC_CLIENT_ID is required/,
    )
  })

  it('rejects an unknown SIGNUP_MODE', () => {
    expect(() => parseConfig({ ...base, SIGNUP_MODE: 'closed' })).toThrow(/SIGNUP_MODE/)
  })
})
