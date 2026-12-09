/**
 * Server configuration, read from environment variables. Everything an
 * operator can set is parsed and checked here, so a bad value fails with a
 * clear message instead of surfacing later as a confusing error.
 *
 * docs/configuration.md documents every variable. Keep the two in step.
 *
 * Server-only: never import this from client code.
 */
import { z } from 'zod'

/** Used only in development when SESSION_SECRET is unset. Never in production. */
const DEV_SESSION_SECRET = 'development-only-session-secret-do-not-use-in-production'

const list = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )

const bool = z
  .enum(['true', 'false', '1', '0', 'yes', 'no', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1' || v === 'yes')

const schema = z.object({
  NODE_ENV: z.string().optional(),
  PUBLIC_URL: z.url().optional(),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required.'),
  SESSION_SECRET: z.string().optional(),
  OIDC_ISSUER: z.url({ error: 'OIDC_ISSUER must be the URL of your identity provider.' }),
  OIDC_CLIENT_ID: z.string().min(1, 'OIDC_CLIENT_ID is required.'),
  OIDC_CLIENT_SECRET: z.string().optional(),
  OIDC_SCOPES: z.string().optional(),
  SIGNUP_MODE: z.enum(['invite', 'open']).optional(),
  ADMIN_SUBJECTS: list,
  MIGRATE_ON_START: bool,
  TRUST_PROXY: bool,
})

export type SignupMode = 'invite' | 'open'

export interface Config {
  production: boolean
  /** The address people use to reach the app, without a trailing slash. */
  publicUrl: string
  /** Whether cookies get the Secure flag: true when publicUrl is https. */
  secureCookies: boolean
  databaseUrl: string
  sessionSecret: string
  oidc: {
    issuer: string
    clientId: string
    /** Absent for a public client, which relies on PKCE alone. */
    clientSecret?: string
    scopes: string
    callbackUrl: string
    logoutReturnUrl: string
  }
  signupMode: SignupMode
  /** OIDC subjects (`sub`) of administrators. They can sign up without an invite. */
  adminSubjects: string[]
  migrateOnStart: boolean
  /** Take the client's address from X-Forwarded-For (set by a trusted reverse proxy). */
  trustProxy: boolean
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

/** Parse configuration from an environment. Throws ConfigError listing every problem. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  // Treat empty strings as unset, as most container platforms can't unset a variable.
  const cleaned = Object.fromEntries(
    Object.entries(env).map(([k, v]) => [k, v === '' ? undefined : v]),
  )
  const result = schema.safeParse(cleaned)
  if (!result.success) {
    const problems = result.error.issues.map((i) => {
      const name = i.path.join('.')
      return i.code === 'invalid_type' && i.input === undefined
        ? `${name} is required.`
        : `${name}: ${i.message}`
    })
    throw new ConfigError(`Invalid configuration:\n  - ${problems.join('\n  - ')}`)
  }
  const e = result.data
  const production = e.NODE_ENV === 'production'
  const problems: string[] = []

  if (production && !e.PUBLIC_URL) problems.push('PUBLIC_URL is required in production.')
  const publicUrl = (e.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/+$/, '')

  let sessionSecret = e.SESSION_SECRET
  if (!sessionSecret || sessionSecret.length < 32) {
    if (production || sessionSecret) {
      problems.push(
        'SESSION_SECRET must be at least 32 characters. Generate one with: openssl rand -hex 32',
      )
    } else {
      sessionSecret = DEV_SESSION_SECRET
    }
  }

  if (problems.length > 0) {
    throw new ConfigError(`Invalid configuration:\n  - ${problems.join('\n  - ')}`)
  }

  return {
    production,
    publicUrl,
    secureCookies: publicUrl.startsWith('https://'),
    databaseUrl: e.DATABASE_URL,
    sessionSecret: sessionSecret!,
    oidc: {
      issuer: e.OIDC_ISSUER,
      clientId: e.OIDC_CLIENT_ID,
      clientSecret: e.OIDC_CLIENT_SECRET,
      scopes: withOpenidScope(e.OIDC_SCOPES),
      callbackUrl: `${publicUrl}/auth/callback`,
      logoutReturnUrl: `${publicUrl}/`,
    },
    signupMode: e.SIGNUP_MODE ?? 'invite',
    adminSubjects: e.ADMIN_SUBJECTS,
    migrateOnStart: e.MIGRATE_ON_START,
    trustProxy: e.TRUST_PROXY,
  }
}

/**
 * The app needs only the `sub` claim, so the default asks for nothing else.
 * `openid` is always included, as OIDC requires it.
 */
function withOpenidScope(scopes: string | undefined): string {
  const parts = (scopes ?? '').split(/\s+/).filter(Boolean)
  return ['openid', ...parts.filter((s) => s !== 'openid')].join(' ')
}

let cached: Config | undefined

/** The process's configuration, parsed once on first use. */
export function getConfig(): Config {
  cached ??= parseConfig(process.env)
  return cached
}

/** Test hook. */
export function resetConfigForTests(): void {
  cached = undefined
}
