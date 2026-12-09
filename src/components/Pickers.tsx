/**
 * Search-as-you-type pickers for countries (searched in the browser) and
 * places (searched on the server, so the place list never ships to the
 * browser).
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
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
  message,
  onPick,
  hint,
}: {
  label: string
  placeholder: string
  results: T[]
  query: string
  message: string
  onQuery: (q: string) => void
  onPick: (option: T) => void
  hint?: ReactNode
}) {
  const id = useId()
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  // Never below 0: an arrow key pressed before results arrive must still
  // leave the first result highlighted once they do.
  const activeIndex = Math.max(0, Math.min(active, results.length - 1))

  function highlight(index: number) {
    const next = Math.max(0, index)
    setActive(next)
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }

  function pick(option: T) {
    onPick(option)
    onQuery('')
    setOpen(false)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      highlight(open ? Math.min(activeIndex + 1, results.length - 1) : 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      highlight(Math.max(activeIndex - 1, 0))
    } else if (e.key === 'Enter' && open && query.trim()) {
      e.preventDefault()
      const option = results[activeIndex]
      if (option) pick(option)
    } else if (e.key === 'Escape') {
      // Closing the list uses up this Escape, so whatever is around the box
      // (like an open panel) doesn't close too.
      if (showList) e.preventDefault()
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
        aria-controls={showList ? `${id}-list` : undefined}
        aria-activedescendant={showList ? `${id}-option-${activeIndex}` : undefined}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        className="mt-1 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 outline-none focus:border-sea"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setActive(0)
          onQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => {
          setOpen(true)
          setActive(0)
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-ink-soft">{hint}</p>}
      <p role="status" className={open && query.trim() && !showList ? 'mt-1 text-sm text-ink-soft' : 'sr-only'}>
        {open && query.trim() && (showList ? `${results.length} suggestions available.` : message)}
      </p>
      {showList && (
        <ul
          id={`${id}-list`}
          ref={list}
          aria-label={label}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-ink/15 bg-white py-1 shadow-lg"
        >
          {results.map((r, i) => (
            <li
              key={r.key}
              role="option"
              id={`${id}-option-${i}`}
              aria-selected={i === activeIndex}
              className={`flex cursor-pointer items-center px-3 py-2 text-sm ${i === activeIndex ? 'bg-paper-deep' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(r)}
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

export function Chip({ children, onRemove, removeLabel }: { children: ReactNode; onRemove: () => void; removeLabel: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-ink/20 bg-white px-3 py-1 text-sm">
      {children}
      <button
        type="button"
        onClick={onRemove}
        className="-my-1 -mr-2 grid size-8 place-items-center rounded-full text-lg leading-none text-ink-soft hover:bg-paper-deep hover:text-stamp"
        aria-label={removeLabel}
      >
        ×
      </button>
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
  const results = searchCountries(query, 12 + exclude.length)
    .filter((c) => !exclude.includes(c.code))
    .slice(0, 12)
    .map((c) => ({ key: c.code, label: <CountryLabel code={c.code} />, code: c.code }))
  return (
    <SearchBox
      label={label}
      placeholder="Type a country"
      query={query}
      onQuery={setQuery}
      results={results}
      message="No matching countries."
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
  const [response, setResponse] = useState<{
    query: string
    countries: string
    places: PlaceOption[]
    failed: boolean
  } | null>(null)
  const countryKey = (countries ?? []).join(',')

  useEffect(() => {
    if (query.trim().length < 2) return
    let stale = false
    const t = setTimeout(async () => {
      try {
        const found = await searchPlacesFn({
          data: { q: query, countries: countryKey ? countryKey.split(',') : undefined },
        })
        if (!stale) setResponse({ query, countries: countryKey, places: found, failed: false })
      } catch {
        if (!stale) setResponse({ query, countries: countryKey, places: [], failed: true })
      }
    }, 200)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [query, countryKey])

  const current = response?.query === query && response.countries === countryKey ? response : null
  const message = query.trim().length < 2 ? 'Type at least two letters.'
    : !current ? 'Searching for places…'
    : current.failed ? 'Search failed. Edit your search to try again.'
    : 'No matching places. Try a nearby city or a different spelling.'
  const options = (current?.places ?? [])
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
      message={message}
      onPick={(o) => onPick(o.place)}
      hint={hint}
    />
  )
}
