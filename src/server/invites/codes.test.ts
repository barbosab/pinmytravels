import { describe, expect, it } from 'vitest'
import { formatInviteCode, generateInviteCode, normalizeInviteCode } from './codes'

describe('invite codes', () => {
  it('generates 12 unambiguous characters', () => {
    for (let i = 0; i < 50; i++) expect(generateInviteCode()).toMatch(/^[a-hjkmnp-z2-9]{12}$/)
  })

  it('round-trips through display form', () => {
    const code = generateInviteCode()
    expect(normalizeInviteCode(` ${formatInviteCode(code).toUpperCase()} `)).toBe(code)
  })
})
