import { describe, expect, it } from 'vitest'
import { validateHandle } from './handle'

describe('validateHandle', () => {
  it('accepts and normalizes a good handle', () => {
    expect(validateHandle('  Globe_Trotter-9 ')).toEqual({ valid: true, handle: 'globe_trotter-9' })
  })

  it.each(['ab', 'a'.repeat(25), '-start', 'end_', 'has space', 'émile', 'a.b'])(
    'rejects %j',
    (input) => {
      expect(validateHandle(input).valid).toBe(false)
    },
  )

  it('rejects reserved handles in any case', () => {
    expect(validateHandle('Admin')).toEqual({ valid: false, reason: 'That handle is reserved.' })
  })
})
