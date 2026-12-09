import { useEffect, useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { Passport } from '../components/Passport'
import { countryName } from '../lib/countries'
import { requireAccount } from '../lib/guards'
import { getOwnPassportFn, setSharingFn } from '../server/functions/passport'

export const Route = createFileRoute('/passport')({
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  loader: () => getOwnPassportFn({ data: {} }),
  head: () => ({ meta: [{ title: 'Your passport · Pin My Travels' }] }),
  component: PassportPage,
})

function PassportPage() {
  const { passport, shareToken } = Route.useLoaderData()
  const { user } = Route.useRouteContext()
  const home = user?.homeCountry
  return (
    <section className="space-y-8">
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Your passport</h1>
          <p className="mt-1 text-ink-soft">
            A stamp for every country on every trip you've taken.
            {home && ` Trips in your home country (${countryName(home)}) count toward your countries, without a stamp.`}
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="rounded-full border border-ink/20 bg-white px-4 py-2 font-semibold hover:bg-paper-deep"
        >
          Print
        </button>
      </div>

      <SharePanel token={shareToken} />

      {passport.stamps.length === 0 && (
        <p className="no-print rounded-xl border border-dashed border-ink/20 bg-white/60 p-4 text-sm text-ink-soft">
          No stamps yet. They appear for trips that have started.{' '}
          <Link to="/trips/new" className="text-sea-deep underline">
            Add a trip
          </Link>
        </p>
      )}

      <Passport passport={passport} />
    </section>
  )
}

function SharePanel({ token }: { token: string | null }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  // The full address needs the browser's origin; render the path until then.
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])
  const link = token ? `${origin}/p/${token}` : null

  async function change(enabled: boolean, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(true)
    setError(null)
    try {
      await setSharingFn({ data: { enabled } })
      await router.invalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!link) return
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="no-print rounded-2xl border border-ink/15 bg-white/80 p-5">
      <h2 className="font-semibold">Share your passport</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Anyone with the link sees your handle and the countries and years of trips that have ended. Never
        notes, cities, exact dates, or trips that are under way or still to come.
      </p>
      {link ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              readOnly
              value={link}
              aria-label="Share link"
              className="min-w-0 flex-1 rounded-lg border border-ink/25 bg-paper px-3 py-2 font-mono text-sm"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button
              onClick={copy}
              className="rounded-full bg-sea px-4 py-2 text-sm font-semibold text-white hover:bg-sea-deep"
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <button
              disabled={busy}
              onClick={() => change(true, 'Make a new link? The current link stops working.')}
              className="rounded-full border border-ink/20 px-3 py-1.5 hover:bg-paper-deep disabled:opacity-50"
            >
              Make a new link
            </button>
            <button
              disabled={busy}
              onClick={() => change(false, 'Stop sharing? The link stops working.')}
              className="rounded-full border border-stamp/40 px-3 py-1.5 text-stamp hover:bg-stamp/10 disabled:opacity-50"
            >
              Stop sharing
            </button>
          </div>
        </div>
      ) : (
        <button
          disabled={busy}
          onClick={() => change(true)}
          className="mt-4 rounded-full bg-sea px-4 py-2 text-sm font-semibold text-white hover:bg-sea-deep disabled:opacity-50"
        >
          Create a share link
        </button>
      )}
      {error && <p className="mt-2 text-sm text-stamp">{error}</p>}
    </div>
  )
}
