import { useState, type FormEvent } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { PageCard } from '../../components/PageCard'
import { Chip, CountryLabel, CountrySearch, PlaceSearch, placeLabel } from '../../components/Pickers'
import { NotesPrivacyHint, TextProblem } from '../../components/TripForm'
import { countryName, isCountryCode } from '../../lib/countries'
import { requireAccount } from '../../lib/guards'
import { NOTES_MAX_LENGTH } from '../../lib/text-screening'
import { createWishFn, type PlaceOption } from '../../server/functions/travel'

export const Route = createFileRoute('/wishes/new')({
  validateSearch: (search: Record<string, unknown>): { country?: string } => ({
    country: typeof search.country === 'string' && isCountryCode(search.country) ? search.country : undefined,
  }),
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  head: () => ({ meta: [{ title: 'Add to wish list · Pin My Travels' }] }),
  component: NewWish,
})

function NewWish() {
  const navigate = useNavigate()
  const { country: initialCountry } = Route.useSearch()
  const [kind, setKind] = useState<'country' | 'place'>('country')
  const [country, setCountry] = useState<string | null>(initialCountry ?? null)
  const [place, setPlace] = useState<PlaceOption | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await createWishFn({
        data: kind === 'place' && place ? { placeId: place.id, note } : { countryCode: country ?? undefined, note },
      })
      await navigate({ to: '/' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  const ready = kind === 'place' ? Boolean(place) : Boolean(country)

  return (
    <PageCard kicker="Wish list" title="Where do you want to go?">
      <form onSubmit={onSubmit} className="space-y-6">
        <div className="flex gap-4 text-sm">
          {(['country', 'place'] as const).map((k) => (
            <label key={k} className="flex items-center gap-2">
              <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
              {k === 'country' ? 'A country' : 'A city or town'}
            </label>
          ))}
        </div>

        {kind === 'country' ? (
          <div className="space-y-2">
            <CountrySearch label="Country" onPick={setCountry} />
            {country && (
              <Chip removeLabel={`Remove ${countryName(country)}`} onRemove={() => setCountry(null)}>
                <CountryLabel code={country} />
              </Chip>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <PlaceSearch label="City or town" onPick={setPlace} />
            {place && <Chip removeLabel={`Remove ${placeLabel(place)}`} onRemove={() => setPlace(null)}>📍 {placeLabel(place)}</Chip>}
          </div>
        )}

        <label className="block text-sm">
          <span className="font-semibold">Note (optional)</span>
          <textarea
            className="mt-1 min-h-24 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 outline-none focus:border-sea"
            value={note}
            maxLength={NOTES_MAX_LENGTH}
            placeholder="See the cherry blossoms"
            onChange={(e) => setNote(e.target.value)}
          />
          <span className="mt-1 block text-xs text-ink-soft">
            <NotesPrivacyHint />
          </span>
          <TextProblem text={note} />
        </label>

        {error && <p role="alert" className="rounded-lg bg-stamp/10 px-3 py-2 text-sm text-stamp">{error}</p>}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={busy || !ready}
            className="atlas-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Add to wish list'}
          </button>
          <a href="/" className="text-sm text-ink-soft hover:text-ink">
            Cancel
          </a>
        </div>
      </form>
    </PageCard>
  )
}
