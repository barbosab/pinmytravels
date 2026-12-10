import { useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { countryName } from '../lib/countries'
import type { DatePrecision } from '../lib/dates'
import { NOTES_MAX_LENGTH, TITLE_MAX_LENGTH, screenText } from '../lib/text-screening'
import type { PinPlace, TripView } from '../lib/travel'
import { createTripFn, deleteTripFn, updateTripFn } from '../server/functions/travel'
import { Chip, CountryLabel, CountrySearch, PlaceSearch, placeLabel } from './Pickers'

const input =
  'mt-1 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 outline-none focus:border-sea'

export function NotesPrivacyHint() {
  return (
    <span>
      Private: only you can see notes. Leave out names, contact details, and document, booking or card
      numbers.
    </span>
  )
}

export function TextProblem({ text }: { text: string }) {
  const screened = text.trim() ? screenText(text) : { ok: true as const }
  if (screened.ok) return null
  return <p className="mt-1 text-xs text-stamp">{screened.reason}</p>
}

export function TripForm({ trip, initialCountry }: { trip?: TripView; initialCountry?: string }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState(trip?.title ?? '')
  const [countries, setCountries] = useState<string[]>(
    trip?.countries ?? (initialCountry ? [initialCountry] : []),
  )
  const [places, setPlaces] = useState<PinPlace[]>(trip?.places ?? [])
  const [precision, setPrecision] = useState<DatePrecision>(trip?.precision ?? 'day')
  const [start, setStart] = useState(trip ? toInput(trip.startOn, trip.precision) : '')
  const [end, setEnd] = useState(trip?.endOn ? toInput(trip.endOn, trip.precision) : '')
  const [approximate, setApproximate] = useState(trip?.approximate ?? false)
  const [notes, setNotes] = useState(trip?.notes ?? '')
  const [pending, setPending] = useState<'save' | 'delete' | null>(null)
  const busy = pending !== null
  const [error, setError] = useState<string | null>(null)

  function switchPrecision(p: DatePrecision) {
    setPrecision(p)
    setStart((v) => (v ? toInput(fromInput(v), p) : v))
    setEnd((v) => (v ? toInput(fromInput(v), p) : v))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setPending('save')
    const data = {
      title,
      countries,
      placeIds: places.map((p) => p.id),
      precision,
      approximate,
      start,
      end: end || null,
      notes,
    }
    try {
      if (trip) await updateTripFn({ data: { id: trip.id, trip: data } })
      else await createTripFn({ data })
      // Confirming guessed dates one trip after another: back to the ones still to do.
      await navigate(trip?.approximate ? { to: '/', search: { dates: 'approximate' } } : { to: '/' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setPending(null)
    }
  }

  async function onDelete() {
    if (!trip || !window.confirm('Delete this trip? This cannot be undone.')) return
    setPending('delete')
    try {
      await deleteTripFn({ data: { id: trip.id } })
      await navigate({ to: '/' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setPending(null)
    }
  }

  const dateType = precision === 'month' ? 'month' : 'date'
  // A year is just a number: the browser's date pickers have no year-only mode.
  const dateInput = (value: string, set: (v: string) => void, extra: { required?: boolean; min?: string }) =>
    precision === 'year' ? (
      <input
        type="number"
        inputMode="numeric"
        min={extra.min || 1900}
        max={2200}
        step={1}
        placeholder={extra.required ? '2015' : undefined}
        className={input}
        value={value}
        onChange={(e) => set(e.target.value)}
        required={extra.required}
      />
    ) : (
      <input type={dateType} className={input} value={value} min={extra.min} onChange={(e) => set(e.target.value)} required={extra.required} />
    )

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="space-y-2">
        <CountrySearch
          label="Countries"
          hint="Choose a country or add a city below to include its country."
          exclude={countries}
          onPick={(code) => setCountries((c) => [...c, code])}
        />
        {countries.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {countries.map((code) => (
              <Chip removeLabel={`Remove ${countryName(code)}`} key={code} onRemove={() => setCountries((c) => c.filter((x) => x !== code))}>
                <CountryLabel code={code} />
              </Chip>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <PlaceSearch
          label="Cities and towns (optional)"
          countries={countries.length ? countries : undefined}
          exclude={places.map((p) => p.id)}
          hint={
            countries.length
              ? 'Searching the countries above. Pins go on the city, never an exact address.'
              : 'Pins go on the city, never an exact address. Its country is added for you.'
          }
          onPick={(p) => {
            setPlaces((ps) => [...ps, p])
            setCountries((c) => (c.includes(p.countryCode) ? c : [...c, p.countryCode]))
          }}
        />
        {places.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {places.map((p) => (
              <Chip removeLabel={`Remove ${placeLabel(p)}`} key={p.id} onRemove={() => setPlaces((ps) => ps.filter((x) => x.id !== p.id))}>
                📍 {placeLabel(p)}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">When</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {(['day', 'month', 'year'] as const).map((p) => (
            <label key={p} className="flex items-center gap-2">
              <input
                type="radio"
                name="precision"
                checked={precision === p}
                onChange={() => switchPrecision(p)}
              />
              {p === 'day' ? 'Exact dates' : p === 'month' ? 'Just the month' : 'Just the year'}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-semibold">Start (required)</span>
            {dateInput(start, setStart, { required: true })}
          </label>
          <label className="block text-sm">
            <span className="font-semibold">End (optional)</span>
            {dateInput(end, setEnd, { min: start || undefined })}
          </label>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1 size-4 shrink-0"
            checked={approximate}
            onChange={(e) => setApproximate(e.target.checked)}
          />
          <span>
            <span className="font-semibold">These dates are a guess</span>
            <span className="block text-xs text-ink-soft">
              {trip?.approximate
                ? 'Found the real dates? Put them in and untick this.'
                : 'The trip shows "about" its dates, and the map page can list every trip still to confirm.'}
            </span>
          </span>
        </label>
      </fieldset>

      <label className="block text-sm">
        <span className="font-semibold">Title (optional)</span>
        <input
          className={input}
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          placeholder="Spring in Portugal"
          onChange={(e) => setTitle(e.target.value)}
        />
        <TextProblem text={title} />
      </label>

      <label className="block text-sm">
        <span className="font-semibold">Notes (optional)</span>
        <textarea
          className={`${input} min-h-28`}
          value={notes}
          maxLength={NOTES_MAX_LENGTH}
          onChange={(e) => setNotes(e.target.value)}
        />
        <span className="mt-1 block text-xs text-ink-soft">
          <NotesPrivacyHint />
        </span>
        <TextProblem text={notes} />
      </label>

      {error && <p role="alert" className="rounded-lg bg-stamp/10 px-3 py-2 text-sm text-stamp">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || (countries.length === 0 && places.length === 0) || !start}
          className="atlas-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending === 'save' ? 'Saving…' : trip ? 'Save trip' : 'Add trip'}
        </button>
        <a href="/" className="text-sm text-ink-soft hover:text-ink">
          Cancel
        </a>
        {trip && (
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            className="ml-auto rounded-full border border-stamp/40 px-4 py-2 text-sm text-stamp hover:bg-stamp/10"
          >
            {pending === 'delete' ? 'Deleting…' : 'Delete trip'}
          </button>
        )}
      </div>
    </form>
  )
}

/** A stored date as an <input> value: 'YYYY-MM-DD', 'YYYY-MM' (month precision) or 'YYYY' (year precision). */
function toInput(date: string, precision: DatePrecision): string {
  return precision === 'year' ? date.slice(0, 4) : precision === 'month' ? date.slice(0, 7) : date
}

/** Any <input> value back to a full date, the first day of its month or year. */
function fromInput(value: string): string {
  return value.length === 4 ? `${value}-01-01` : value.length === 7 ? `${value}-01` : value
}
