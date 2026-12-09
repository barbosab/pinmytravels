import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { GENERIC_ERROR_MESSAGE, TooManyRequestsError, UnauthorizedError, ValidationError, toPublicError } from './errors'

describe('toPublicError', () => {
  it('passes app errors through with their status', () => {
    const e = new ValidationError('Use 3 to 24 characters.')
    expect(toPublicError(e)).toEqual({ error: e, status: 400, unexpected: false })
    expect(toPublicError(new UnauthorizedError()).status).toBe(401)
    expect(toPublicError(new TooManyRequestsError(30)).status).toBe(429)
  })

  it('hides anything unexpected behind a generic message', () => {
    const r = toPublicError(new Error('connect ECONNREFUSED 10.0.0.5:5432 password=hunter2'))
    expect(r).toMatchObject({ status: 500, unexpected: true })
    expect(r.error.message).toBe(GENERIC_ERROR_MESSAGE)
    expect(toPublicError('a string').error.message).toBe(GENERIC_ERROR_MESSAGE)
  })

  it('turns input schema failures into a 400 without the details', () => {
    const parsed = z.object({ id: z.uuid() }).safeParse({ id: 'nope' })
    const r = toPublicError(parsed.error)
    expect(r).toMatchObject({ status: 400, unexpected: false })
    expect(r.error.message).toMatch(/wasn't valid/)
    expect(r.error.message).not.toContain('uuid')
  })

  it('tells people roughly how long to wait', () => {
    expect(new TooManyRequestsError(20).message).toMatch(/a minute/)
    expect(new TooManyRequestsError(400).message).toMatch(/a few minutes/)
  })
})
