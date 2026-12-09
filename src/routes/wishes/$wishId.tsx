import { useState, type FormEvent } from 'react'
import { createFileRoute, notFound, useNavigate } from '@tanstack/react-router'
import { PageCard } from '../../components/PageCard'
import { CountryLabel, placeLabel } from '../../components/Pickers'
import { NotesPrivacyHint, TextProblem } from '../../components/TripForm'
import { requireAccount } from '../../lib/guards'
import { NOTES_MAX_LENGTH } from '../../lib/text-screening'
import { deleteWishFn, getTravelFn, updateWishFn } from '../../server/functions/travel'

export const Route = createFileRoute('/wishes/$wishId')({
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  loader: async ({ params }) => {
    const { wishes } = await getTravelFn()
    const wish = wishes.find((w) => w.id === params.wishId)
    if (!wish) throw notFound()
    return wish
  },
  head: () => ({ meta: [{ title: 'Wish list · Pin My Travels' }] }),
  component: EditWish,
})

function EditWish() {
  const wish = Route.useLoaderData()
  const navigate = useNavigate()
  const [note, setNote] = useState(wish.note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>) {
    setError(null)
    setBusy(true)
    try {
      await action()
      await navigate({ to: '/' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void run(() => updateWishFn({ data: { id: wish.id, note } }))
  }

  return (
    <PageCard kicker="Wish list" title={wish.place ? placeLabel(wish.place) : 'Country'}>
      {!wish.place && (
        <p className="-mt-3 mb-6 text-lg">
          <CountryLabel code={wish.countryCode} />
        </p>
      )}
      <form onSubmit={onSubmit} className="space-y-6">
        <label className="block text-sm">
          <span className="font-semibold">Note</span>
          <textarea
            className="mt-1 min-h-24 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 outline-none focus:border-sea"
            value={note}
            maxLength={NOTES_MAX_LENGTH}
            onChange={(e) => setNote(e.target.value)}
          />
          <span className="mt-1 block text-xs text-ink-soft">
            <NotesPrivacyHint />
          </span>
          <TextProblem text={note} />
        </label>
        {error && <p className="rounded-lg bg-stamp/10 px-3 py-2 text-sm text-stamp">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-sea px-5 py-2.5 font-semibold text-white hover:bg-sea-deep disabled:opacity-50"
          >
            Save
          </button>
          <a href="/" className="text-sm text-ink-soft hover:text-ink">
            Cancel
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Remove this from your wish list?')) {
                void run(() => deleteWishFn({ data: { id: wish.id } }))
              }
            }}
            className="ml-auto rounded-full border border-stamp/40 px-4 py-2 text-sm text-stamp hover:bg-stamp/10"
          >
            Remove from wish list
          </button>
        </div>
      </form>
    </PageCard>
  )
}
