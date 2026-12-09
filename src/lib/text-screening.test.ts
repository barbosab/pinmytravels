import { describe, expect, it } from 'vitest'
import { NOTES_MAX_LENGTH, cleanText, screenText } from './text-screening'

describe('screenText', () => {
  it.each([
    'Pastel de nata in Belem. Tram 28 up to the castle.',
    'Flew in on 2024-05-03 and left 12/05/2024.',
    'Route 66 road trip, about 3,900 km in 2 weeks.',
    'Boeing 787 both ways; gate B12.',
    'Met up with old friends from school.',
    'Summer of 2019, then again in 2023.',
  ])('allows %j', (text) => {
    expect(screenText(text)).toEqual({ ok: true })
  })

  it.each([
    ['write to me at someone@example.com', /email/],
    ['photos at https://example.com/album', /links/],
    ['see www.example.org', /links/],
    ['host: +351 912 345 678', /phone/],
    ['(617) 555-0142', /phone/],
    ['passport expires next year', /document/],
    ['booking reference ABC123', /document/],
    ['PNR is in my email', /document/],
    ['code X7K29P41', /codes/],
    ['membership 4XTR88812', /codes/],
  ])('rejects %j', (text, reason) => {
    const result = screenText(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toMatch(reason)
  })
})

describe('cleanText', () => {
  it('trims and turns empty into null', () => {
    expect(cleanText('  hi  ', 'Notes', 10)).toEqual({ ok: true, value: 'hi' })
    expect(cleanText('   ', 'Notes', 10)).toEqual({ ok: true, value: null })
    expect(cleanText(undefined, 'Notes', 10)).toEqual({ ok: true, value: null })
  })

  it('enforces the length and names the field', () => {
    const r = cleanText('x'.repeat(NOTES_MAX_LENGTH + 1), 'Notes', NOTES_MAX_LENGTH)
    expect(r).toEqual({ ok: false, reason: `Notes can be at most ${NOTES_MAX_LENGTH} characters.` })
    expect(cleanText('mail a@b.co', 'Title', 80)).toMatchObject({ ok: false, reason: /^Title: / })
  })
})
