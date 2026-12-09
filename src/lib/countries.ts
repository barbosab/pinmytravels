/**
 * Countries, keyed by ISO 3166-1 alpha-2 code (plus XK for Kosovo). Names come
 * from src/data/country-names.json (scripts/build-geodata.ts).
 */
import names from '../data/country-names.json'

const NAMES = names as Record<string, string>

export interface Country {
  code: string
  name: string
  flag: string
}

export function isCountryCode(code: string): boolean {
  return Object.hasOwn(NAMES, code)
}

export function countryName(code: string): string {
  return NAMES[code] ?? code
}

/** The flag emoji: the code's two letters as regional indicator symbols. */
export function countryFlag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return ''
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65))
}

export const COUNTRIES: Country[] = Object.keys(NAMES)
  .map((code) => ({ code, name: NAMES[code]!, flag: countryFlag(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))

/** Lower case, without accents: for matching what people type. */
export function foldForSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

export function searchCountries(query: string, limit = 8): Country[] {
  const q = foldForSearch(query)
  if (!q) return []
  const starts: Country[] = []
  const contains: Country[] = []
  for (const c of COUNTRIES) {
    const name = foldForSearch(c.name)
    if (name.startsWith(q) || c.code.toLowerCase() === q) starts.push(c)
    else if (name.includes(q)) contains.push(c)
  }
  return [...starts, ...contains].slice(0, limit)
}
