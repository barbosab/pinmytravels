import { beforeEach, describe, expect, it } from 'vitest'
import { TooManyRequestsError } from './errors'
import { hit, resetRateLimitsForTests } from './rate-limit'

const limit = { name: 'test', max: 3, windowMs: 60_000 }

beforeEach(() => resetRateLimitsForTests())

describe('hit', () => {
  it('allows up to the limit in a window, then refuses with a wait time', () => {
    const t = 1_000_000
    hit(limit, 'a', t)
    hit(limit, 'a', t + 1)
    hit(limit, 'a', t + 2)
    try {
      hit(limit, 'a', t + 30_000)
      expect.unreachable()
    } catch (err) {
      expect(err).toBeInstanceOf(TooManyRequestsError)
      expect((err as TooManyRequestsError).retryAfterSeconds).toBe(30)
    }
  })

  it('counts each key and limit separately', () => {
    const t = 2_000_000
    for (let i = 0; i < 3; i++) hit(limit, 'a', t)
    expect(() => hit(limit, 'b', t)).not.toThrow()
    expect(() => hit({ ...limit, name: 'other' }, 'a', t)).not.toThrow()
  })

  it('starts again after the window', () => {
    const t = 3_000_000
    for (let i = 0; i < 3; i++) hit(limit, 'a', t)
    expect(() => hit(limit, 'a', t + 60_000)).not.toThrow()
  })
})
