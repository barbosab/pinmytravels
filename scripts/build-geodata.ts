/**
 * Regenerates the bundled geographic data from the packages it comes from.
 * Run with `npm run geodata` after updating world-atlas, i18n-iso-countries
 * or all-the-cities. The outputs are committed, so a normal build needs none
 * of these packages.
 *
 *   src/data/countries.topo.json  country outlines for the map (browser)
 *   src/data/country-names.json   ISO 3166-1 alpha-2 code -> English name
 *   src/data/country-points.json  [lon, lat] of countries too small to outline
 *   src/server/places/cities.json the place list for pins (server only)
 *
 * Sources and licenses: src/data/README.md.
 */
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { presimplify, quantile, simplify } from 'topojson-simplify'
import { quantize } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'

const require = createRequire(import.meta.url)

// --- Country names -----------------------------------------------------------

const isoCountries = require('i18n-iso-countries')
isoCountries.registerLocale(require('i18n-iso-countries/langs/en.json'))

// Names people use, where the package's short form is formal or ambiguous.
const NAME_OVERRIDES: Record<string, string> = {
  BN: 'Brunei',
  BQ: 'Caribbean Netherlands',
  BO: 'Bolivia',
  CD: 'DR Congo',
  CG: 'Republic of the Congo',
  CV: 'Cabo Verde',
  FM: 'Micronesia',
  GB: 'United Kingdom',
  IR: 'Iran',
  KP: 'North Korea',
  KR: 'South Korea',
  LA: 'Laos',
  MD: 'Moldova',
  MK: 'North Macedonia',
  PS: 'Palestine',
  RU: 'Russia',
  SY: 'Syria',
  TR: 'Türkiye',
  TW: 'Taiwan',
  TZ: 'Tanzania',
  US: 'United States',
  VA: 'Vatican City',
  VE: 'Venezuela',
  VG: 'British Virgin Islands',
  VI: 'U.S. Virgin Islands',
  VN: 'Vietnam',
}

const aliasNames: Record<string, string> = isoCountries.getNames('en', { select: 'alias' })
const countryNames: Record<string, string> = {}
for (const code of Object.keys(aliasNames).sort()) {
  countryNames[code] = NAME_OVERRIDES[code] ?? aliasNames[code]!
}
const awkward = Object.entries(countryNames).filter(([, n]) => n.includes(','))
if (awkward.length > 0) {
  throw new Error(`Add NAME_OVERRIDES for: ${awkward.map(([c, n]) => `${c} (${n})`).join(', ')}`)
}
writeFileSync('src/data/country-names.json', JSON.stringify(countryNames, null, 1) + '\n')

// --- Country outlines ----------------------------------------------------------

// Natural Earth 1:50m via world-atlas: includes small countries (Singapore,
// Malta, Bahrain...) that the 1:110m set leaves out.
const atlas = require('world-atlas/countries-50m.json') as Topology<{
  countries: GeometryCollection<{ name: string }>
}>
const missingIso: Record<string, string> = { Kosovo: 'XK' }

for (const g of atlas.objects.countries.geometries) {
  const numeric = g.id === undefined ? undefined : String(g.id).padStart(3, '0')
  const code: string | undefined = numeric
    ? isoCountries.numericToAlpha2(numeric)
    : missingIso[(g.properties as { name: string }).name]
  // `c` is the ISO code, or empty for land with none (Somaliland, N. Cyprus...).
  ;(g as { properties: unknown }).properties = { c: code && countryNames[code] ? code : '' }
  delete (g as { id?: unknown }).id
}
delete (atlas.objects as Record<string, unknown>).land

const simplified = simplify(presimplify(atlas), quantile(presimplify(atlas), 0.45))
const outlines = quantize(simplified, 1e5)
writeFileSync('src/data/countries.topo.json', JSON.stringify(outlines))

// --- Places ------------------------------------------------------------------------

interface SourceCity {
  cityId: number
  name: string
  country: string
  featureCode: string
  adminCode: string
  population: number
  loc: { coordinates: [number, number] }
}

// Populated places only: not sections of cities, historical, abandoned or destroyed ones.
const SKIP_FEATURES = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW'])
const cities = (require('all-the-cities') as SourceCity[])
  .filter((c) => !SKIP_FEATURES.has(c.featureCode))
  .filter((c) => c.population >= 15000 || c.featureCode === 'PPLC')
  .filter((c) => countryNames[c.country])
  .sort((a, b) => b.population - a.population || a.cityId - b.cityId)
  .map((c) => [
    c.cityId,
    c.name,
    c.country,
    // Letter codes (US states, for example) help tell same-named places apart;
    // numeric ones mean nothing to a reader.
    /^[A-Z]{2,3}$/.test(c.adminCode) ? c.adminCode : '',
    Math.round(c.loc.coordinates[1] * 1e4) / 1e4,
    Math.round(c.loc.coordinates[0] * 1e4) / 1e4,
    c.population,
  ])
writeFileSync('src/server/places/cities.json', JSON.stringify(cities) + '\n')

// Countries too small for the outlines (Monaco, Vatican City...): their
// capital's location, so the map can still mark them.
const outlined = new Set(outlines.objects.countries.geometries.map((g) => (g.properties as { c: string }).c))
const capitals = (require('all-the-cities') as SourceCity[]).filter((c) => c.featureCode === 'PPLC')
const countryPoints: Record<string, [number, number]> = {}
for (const code of Object.keys(countryNames)) {
  if (outlined.has(code)) continue
  const capital = capitals.find((c) => c.country === code)
  if (capital) {
    countryPoints[code] = [
      Math.round(capital.loc.coordinates[0] * 1e3) / 1e3,
      Math.round(capital.loc.coordinates[1] * 1e3) / 1e3,
    ]
  }
}
writeFileSync('src/data/country-points.json', JSON.stringify(countryPoints) + '\n')

console.log(
  `${Object.keys(countryNames).length} countries, ` +
    `${outlines.objects.countries.geometries.length} outlines, ` +
    `${Object.keys(countryPoints).length} small-country points, ${cities.length} places`,
)
