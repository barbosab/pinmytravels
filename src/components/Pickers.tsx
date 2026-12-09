/**
 * Search-as-you-type pickers for countries (searched in the browser) and
 * places (searched on the server, so the place list never ships to the
 * browser).
 */
import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { countryFlag, countryName, searchCountries } from '../lib/countries'
import { searchPlacesFn, type PlaceOption } from '../server/functions/travel'

interface Option {
  key: string
  label: ReactNode
}

function SearchBox<T extends Option>({
  label,
  placeholder,
  results,
  query,
  onQuery,
  onPick,
  hint,
}: {
  label: string
  placeholder: string
  results: T[]
  query: string
  onQuery: (q: string) => void
  onPick: (option: T) => void
  hint?: ReactNode
}) {
  const id = useId()
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  useEffect(() => setActive(0), [results])

  function pick(option: T) {
    onPick(option)
    onQuery('')
    setOpen(false)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault()
      pick(results[active]!)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showList = open && results.length > 0
  return (
    <div className="relative">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        className="mt-1 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 outline-none focus:border-sea"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          onQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
      />
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
      {showList && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-ink/15 bg-white py-1 shadow-lg"
        >
          {results.map((r, i) => (
            <li
              key={r.key}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer px-3 py-1.5 text-sm ${i === active ? 'bg-paper-deep' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(r)
              }}
              onMouseEnter={() => setActive(i)}
            >
              {r.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Chip({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-ink/20 bg-white px-3 py-1 text-sm">
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          // A 32px circle, pulled into the chip's padding so the chip stays
          // the same size while the target is big enough for a finger.
          className="-my-1 -mr-2 grid size-8 place-items-center rounded-full text-lg leading-none text-ink-soft hover:bg-paper-deep hover:text-stamp"
          aria-label="Remove"
        >
          ×
        </button>
      )}
    </span>
  )
}

export function CountryLabel({ code }: { code: string }) {
  return (
    <span>
      <span aria-hidden className="mr-1">
        {countryFlag(code)}
      </span>
      {countryName(code)}
    </span>
  )
}

export function CountrySearch({
  label,
  exclude = [],
  onPick,
  hint,
}: {
  label: string
  exclude?: string[]
  onPick: (code: string) => void
  hint?: ReactNode
}) {
  const [query, setQuery] = useState('')
  const results = searchCountries(query, 12)
    .filter((c) => !exclude.includes(c.code))
    .map((c) => ({ key: c.code, label: <CountryLabel code={c.code} />, code: c.code }))
  return (
    <SearchBox
      label={label}
      placeholder="Type a country"
      query={query}
      onQuery={setQuery}
      results={results}
      onPick={(o) => onPick(o.code)}
      hint={hint}
    />
  )
}

export function placeLabel(p: { name: string; countryCode: string; region?: string }) {
  return `${p.name}${p.region ? `, ${p.region}` : ''}, ${countryName(p.countryCode)}`
}

export function PlaceSearch({
  label,
  countries,
  exclude = [],
  onPick,
  hint,
}: {
  label: string
  /** Only search these countries, when given. */
  countries?: string[]
  exclude?: number[]
  onPick: (place: PlaceOption) => void
  hint?: ReactNode
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceOption[]>([])
  const countryKey = (countries ?? []).join(',')

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([])
      return
    }
    let stale = false
    const t = setTimeout(async () => {
      try {
        const found = await searchPlacesFn({
          data: { q: query, countries: countryKey ? countryKey.split(',') : undefined },
        })
        if (!stale) setResults(found)
      } catch {
        if (!stale) setResults([])
      }
    }, 200)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [query, countryKey])

  const options = results
    .filter((p) => !exclude.includes(p.id))
    .map((p) => ({
      key: String(p.id),
      place: p,
      label: (
        <span>
          <span aria-hidden className="mr-1">
            {countryFlag(p.countryCode)}
          </span>
          {placeLabel(p)}
        </span>
      ),
    }))

  return (
    <SearchBox
      label={label}
      placeholder="Type a city or town"
      query={query}
      onQuery={setQuery}
      results={options}
      onPick={(o) => onPick(o.place)}
      hint={hint}
    />
  )
}
