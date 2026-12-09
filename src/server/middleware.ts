/**
 * Middleware for every request and every server function (registered in
 * src/start.ts).
 */
import { createCsrfMiddleware, createMiddleware } from '@tanstack/react-start'
import { setResponseHeader, setResponseStatus } from '@tanstack/react-start/server'
import { isNotFound, isRedirect } from '@tanstack/react-router'
import { getConfig } from './config/env'
import { TooManyRequestsError, toPublicError } from './errors'

/**
 * Server function calls must come from this site's own pages. Browsers say
 * where a request came from (Sec-Fetch-Site, Origin); calls from other sites
 * get 403. The session cookie's SameSite=Lax already blocks most of this.
 */
export const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
  origin: (value) => value === new URL(getConfig().publicUrl).origin,
})

/**
 * Only this site's own scripts, styles, images and workers; nothing from
 * anywhere else. 'unsafe-inline' scripts are needed for the framework's
 * inline hydration data. blob: workers are how MapLibre starts its worker.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

export const securityHeadersMiddleware = createMiddleware({ type: 'request' }).server(async ({ next }) => {
  const result = await next()
  try {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (!result.response.headers.has(name)) result.response.headers.set(name, value)
    }
    return result
  } catch {
    // Some responses have read-only headers; copy into a new one.
    const headers = new Headers(result.response.headers)
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) if (!headers.has(name)) headers.set(name, value)
    return {
      ...result,
      response: new Response(result.response.body, {
        status: result.response.status,
        statusText: result.response.statusText,
        headers,
      }),
    }
  }
})

/**
 * Errors from server functions: an AppError keeps its message and gets its
 * status; anything else is logged here and replaced by a generic message.
 */
export const errorMiddleware = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    return await next()
  } catch (err) {
    if (isRedirect(err) || isNotFound(err)) throw err
    const { error, status, unexpected } = toPublicError(err)
    if (unexpected) console.error('[server function]', err)
    setResponseStatus(status)
    if (err instanceof TooManyRequestsError) setResponseHeader('Retry-After', String(err.retryAfterSeconds))
    throw error
  }
})
