import { useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { PageCard } from '../components/PageCard'
import { CountryLabel, CountrySearch } from '../components/Pickers'
import { localToday } from '../lib/dates'
import { requireAccount } from '../lib/guards'
import { deleteAccountFn, exportAccountFn, setHomeCountryFn } from '../server/functions/account'

export const Route = createFileRoute('/account')({
  beforeLoad: ({ context, location }) => ({ user: requireAccount(context, location.href) }),
  head: () => ({ meta: [{ title: 'Your account · Pin My Travels' }] }),
  component: AccountPage,
})

function AccountPage() {
  const { user } = Route.useRouteContext()
  return (
    <div className="space-y-6">
      <PageCard kicker="Your account" title={`@${user.handle}`}>
        <div className="space-y-8">
          <HomeSection home={user.homeCountry} />
          <ExportSection />
          <DeleteSection handle={user.handle} />
        </div>
      </PageCard>
    </div>
  )
}

function HomeSection({ home }: { home: string | null }) {
  const router = useRouter()
  const [changing, setChanging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(countryCode: string | null) {
    setBusy(true)
    setError(null)
    try {
      await setHomeCountryFn({ data: { countryCode } })
      await router.invalidate()
      setChanging(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2 className="font-semibold">Home country</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Colors where you live on your map. Trips at home still pin their cities and count toward your
        countries, but don't get a passport stamp. Only you see it; a shared passport never shows it.
      </p>
      {home && !changing ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-ink/20 bg-white px-3 py-1.5">
            <CountryLabel code={home} />
          </span>
          <button
            onClick={() => setChanging(true)}
            disabled={busy}
            className="rounded-full border border-ink/20 bg-white px-4 py-1.5 text-sm hover:bg-paper-deep disabled:opacity-50"
          >
            Change
          </button>
          <button
            onClick={() => save(null)}
            disabled={busy}
            className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:text-stamp disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <CountrySearch label="Where do you live?" exclude={home ? [home] : []} onPick={(code) => save(code)} />
          {changing && (
            <button onClick={() => setChanging(false)} className="text-sm text-ink-soft hover:text-ink">
              Cancel
            </button>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-stamp">{error}</p>}
    </section>
  )
}

function ExportSection() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function download() {
    setBusy(true)
    setError(null)
    try {
      const data = await exportAccountFn()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pinmytravels-${localToday()}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2 className="font-semibold">Download your data</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Everything you've added: your trips with their places, dates and notes, your wish list, home
        country and friends, as a JSON file.
      </p>
      <button
        onClick={download}
        disabled={busy}
        className="mt-3 rounded-full border border-ink/20 bg-white px-4 py-2 text-sm font-semibold hover:bg-paper-deep disabled:opacity-50"
      >
        {busy ? 'Preparing…' : 'Download my data'}
      </button>
      {error && <p className="mt-2 text-sm text-stamp">{error}</p>}
    </section>
  )
}

function DeleteSection({ handle }: { handle: string }) {
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const matches = confirm.trim().replace(/^@/, '').toLowerCase() === handle

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      const { next } = await deleteAccountFn({ data: { confirmHandle: confirm } })
      window.location.assign(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  return (
    <section className="rounded-xl border border-stamp/30 bg-stamp/5 p-4">
      <h2 className="font-semibold text-stamp">Delete your account</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Deletes your account, trips, notes, wish list, friendships and passport share link right away. This can't be undone,
        so download your data first if you want a copy. Your sign-in with the identity provider isn't
        deleted; signing in again later starts a new, empty account.
      </p>
      <label className="mt-3 block text-sm">
        <span className="font-semibold">Type your handle to confirm</span>
        <input
          className="mt-1 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 outline-none focus:border-stamp"
          value={confirm}
          placeholder={handle}
          autoComplete="off"
          onChange={(e) => setConfirm(e.target.value)}
        />
      </label>
      <button
        onClick={remove}
        disabled={!matches || busy}
        className="mt-3 rounded-full bg-stamp px-4 py-2 text-sm font-semibold text-white hover:bg-[#a33a30] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
      {error && <p className="mt-2 text-sm text-stamp">{error}</p>}
    </section>
  )
}
