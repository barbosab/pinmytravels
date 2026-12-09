import { describe, expect, it } from 'vitest'
import { COUNTRIES, countryFlag, countryName, isCountryCode, searchCountries } from './countries'

describe('countries', () => {
  it('knows codes and friendly names', () => {
    expect(isCountryCode('PT')).toBe(true)
    expect(isCountryCode('XK')).toBe(true)
    expect(isCountryCode('ZZ')).toBe(false)
    expect(isCountryCode('toString')).toBe(false)
    expect(countryName('GB')).toBe('United Kingdom')
    expect(countryName('KR')).toBe('South Korea')
    expect(COUNTRIES.length).toBeGreaterThan(240)
    expect(COUNTRIES.every((c) => !c.name.includes(','))).toBe(true)
  })

  it('makes flag emoji', () => {
    expect(countryFlag('PT')).toBe('🇵🇹')
    expect(countryFlag('xx')).toBe('')
  })

  it('searches by prefix first, ignoring accents and case', () => {
    expect(searchCountries('por')[0]?.code).toBe('PT')
    expect(searchCountries('cote')[0]?.code).toBe('CI')
    expect(searchCountries('land', 40).map((c) => c.code)).toContain('IS')
    expect(searchCountries('jp')[0]?.code).toBe('JP')
    expect(searchCountries('')).toEqual([])
  })
})
