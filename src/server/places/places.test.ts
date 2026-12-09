import { describe, expect, it } from 'vitest'
import { getPlace, searchPlaces } from './places'

describe('places', () => {
  it('finds the biggest matching places first', () => {
    const [first] = searchPlaces('lisb')
    expect(first).toMatchObject({ name: 'Lisbon', countryCode: 'PT' })
  })

  it('matches without accents and by word', () => {
    expect(searchPlaces('sao paulo')[0]).toMatchObject({ countryCode: 'BR' })
    expect(searchPlaces('york').some((p) => p.name === 'New York City')).toBe(true)
  })

  it('filters by country and tells same-named places apart', () => {
    const springfields = searchPlaces('springfield', { countries: ['US'], limit: 20 })
    expect(springfields.length).toBeGreaterThan(3)
    expect(springfields.every((p) => p.countryCode === 'US' && p.region)).toBe(true)
  })

  it('needs two characters and caps the results', () => {
    expect(searchPlaces('l')).toEqual([])
    expect(searchPlaces('sa', { limit: 100 }).length).toBe(20)
  })

  it('looks places up by id', () => {
    const lisbon = searchPlaces('lisbon')[0]!
    expect(getPlace(lisbon.id)).toEqual(lisbon)
    expect(getPlace(1)).toBeUndefined()
  })
})
