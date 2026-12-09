import { useEffect, useMemo, useState } from 'react'
import { Link, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import maplibreCss from 'maplibre-gl/dist/maplibre-gl.css?url'
import { CountryLabel } from '../components/Pickers'
import { TravelMap } from '../components/TravelMap'
import { countryFlag, countryName } from '../lib/countries'
import { formatTripDates, isUpcoming, localToday } from '../lib/dates'
import { STATUS_COLOR, STATUS_LABEL, summarize, type CountryStatus } from '../lib/map-summary'
import type { TravelData, TripView, WishView } from '../lib/travel'
import { createWishFn, deleteWishFn, getTravelFn } from '../server/functions/travel'

export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    // Signed in with the provider but no account yet: finish signing up.
    if (context.authenticated && !context.user) throw redirect({ to: '/signup' })
  },
  // `today` comes from the server so the first render matches the server's
  // HTML; the page then switches to the viewer's own date (useToday).
  loader: async ({ context }): Promise<{ travel: TravelData; today: string } | null> =>
    context.user ? { travel: await getTravelFn(), today: new Date().toISOString().slice(0, 10) } : null,
  head: () => ({ links: [{ rel: 'stylesheet', href: maplibreCss }] }),
  component: Home,
})

function Home() {
  const loaded = Route.useLoaderData()
  if (!loaded) return <Landing />
  return <Dashboard data={loaded.travel} serverToday={loaded.today} />
}

/** Today in the viewer's time zone, after hydration; the server's date before. */
function useToday(serverToday: string): string {
  const [today, setToday] = useState(serverToday)
  useEffect(() => setToday(localToday()), [])
  return today
}

function Dashboard({ data, serverToday }: { data: TravelData; serverToday: string }) {
  const { user } = Route.useRouteContext()
  const today = useToday(serverToday)
  const home = user?.homeCountry ?? null
  const summary = useMemo(() => summarize(data, today, home), [data, today, home])
  const [selected, setSelected] = useState<string | null>(null)
  const empty = data.trips.length === 0 && data.wishes.length === 0

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">@{user?.handle}'s travels</h1>
          <p className="mt-1 text-ink-soft">
            {count(summary.visitedCountries.length, 'country', 'countries')} visited ·{' '}
            {count(data.trips.length, 'trip', 'trips')} · {count(data.wishes.length, 'wish', 'wishes')}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/trips/new" className="rounded-full bg-sea px-4 py-2 font-semibold text-white hover:bg-sea-deep">
            Add a trip
          </Link>
          <Link to="/wishes/new" className="rounded-full border border-ink/20 bg-white px-4 py-2 font-semibold hover:bg-paper-deep">
            Add a wish
          </Link>
        </div>
      </div>

      <TravelMap statuses={summary.statuses} pins={summary.pins} selected={selected} onSelect={setSelected} />
      <Legend home={Boolean(home)} />

      {selected && (
        <CountryPanel
          code={selected}
          status={summary.statuses[selected]}
          data={data}
          today={today}
          onClose={() => setSelected(null)}
        />
      )}

      {empty ? (
        <div className="rounded-2xl border-2 border-dashed border-ink/20 bg-white/60 p-8 text-center">
          <p className="stamp-title text-sm text-stamp">Blank map</p>
          <p className="mt-2 text-ink-soft">
            Add a trip you've taken, or click a country on the map to start.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <TripList trips={data.trips} today={today} />
          <WishList wishes={data.wishes} />
        </div>
      )}
    </section>
  )
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

function Legend({ home }: { home: boolean }) {
  const shown = (Object.keys(STATUS_LABEL) as CountryStatus[]).filter((s) => home || s !== 'home')
  return (
    <ul className="flex flex-wrap gap-4 text-sm text-ink-soft">
      {shown.map((s) => (
        <li key={s} className="flex items-center gap-2">
          <span aria-hidden className="inline-block h-3 w-5 rounded-sm" style={{ background: STATUS_COLOR[s] }} />
          {STATUS_LABEL[s]}
        </li>
      ))}
    </ul>
  )
}

function CountryPanel({
  code,
  status,
  data,
  today,
  onClose,
}: {
  code: string
  status: CountryStatus | undefined
  data: TravelData
  today: string
  onClose: () => void
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const trips = data.trips.filter((t) => t.countries.includes(code))
  const countryWish = data.wishes.find((w) => w.countryCode === code && !w.place)

  async function toggleWish() {
    setError(null)
    try {
      if (countryWish) await deleteWishFn({ data: { id: countryWish.id } })
      else await createWishFn({ data: { countryCode: code } })
      await router.invalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  return (
    <div className="rounded-2xl border border-ink/15 bg-white/80 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            <span aria-hidden className="mr-2">
              {countryFlag(code)}
            </span>
            {countryName(code)}
          </h2>
          <p className="text-sm text-ink-soft">
            {status ? STATUS_LABEL[status] : 'Not on your map yet'}
            {status === 'home' && (trips.length ? ` · ${count(trips.length, 'trip', 'trips')} at home` : ' · Add trips to cities here too')}
          </p>
        </div>
        <button onClick={onClose} className="text-ink-soft hover:text-ink" aria-label="Close">
          ×
        </button>
      </div>
      {trips.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {trips.map((t) => (
            <li key={t.id}>
              <Link to="/trips/$tripId" params={{ tripId: t.id }} className="text-sea-deep underline">
                {t.title || formatTripDates(t.startOn, t.endOn, t.precision)}
              </Link>
              {t.title && <span className="text-ink-soft"> · {formatTripDates(t.startOn, t.endOn, t.precision)}</span>}
              {isUpcoming(t.startOn, today) && <span className="ml-2 text-xs text-[#9a6213]">upcoming</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link
          to="/trips/new"
          search={{ country: code }}
          className="rounded-full bg-sea px-4 py-1.5 font-semibold text-white hover:bg-sea-deep"
        >
          Add a trip here
        </Link>
        {(status !== 'home' || countryWish) && (
          <button onClick={toggleWish} className="rounded-full border border-ink/20 bg-white px-4 py-1.5 hover:bg-paper-deep">
            {countryWish ? 'Remove from wish list' : 'Add to wish list'}
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-stamp">{error}</p>}
    </div>
  )
}

function TripList({ trips, today }: { trips: TripView[]; today: string }) {
  const upcoming = trips.filter((t) => isUpcoming(t.startOn, today)).reverse()
  const past = trips.filter((t) => !isUpcoming(t.startOn, today))
  return (
    <div className="space-y-3">
      <h2 className="stamp-title text-sm text-stamp">Trips</h2>
      {trips.length === 0 && <p className="text-sm text-ink-soft">No trips yet.</p>}
      <ul className="space-y-3">
        {[...upcoming, ...past].map((t) => (
          <li key={t.id}>
            <Link
              to="/trips/$tripId"
              params={{ tripId: t.id }}
              className="block rounded-xl border border-ink/15 bg-white/80 p-4 hover:border-sea"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">
                  {t.title || t.countries.map(countryName).join(', ')}
                </span>
                <span className="shrink-0 text-sm text-ink-soft">
                  {formatTripDates(t.startOn, t.endOn, t.precision)}
                </span>
              </div>
              <p className="mt-1 text-sm">
                <span aria-hidden>{t.countries.map(countryFlag).join(' ')}</span>
                {t.places.length > 0 && (
                  <span className="ml-2 text-ink-soft">{t.places.map((p) => p.name).join(', ')}</span>
                )}
              </p>
              {isUpcoming(t.startOn, today) && (
                <span className="mt-2 inline-block rounded-full bg-sun/20 px-2 py-0.5 text-xs text-[#9a6213]">
                  Upcoming
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function WishList({ wishes }: { wishes: WishView[] }) {
  return (
    <div className="space-y-3">
      <h2 className="stamp-title text-sm text-stamp">Wish list</h2>
      {wishes.length === 0 && <p className="text-sm text-ink-soft">Nothing on your wish list yet.</p>}
      <ul className="space-y-2">
        {wishes.map((w) => (
          <li key={w.id}>
            <Link
              to="/wishes/$wishId"
              params={{ wishId: w.id }}
              className="block rounded-xl border border-ink/15 bg-white/80 px-4 py-3 hover:border-sea"
            >
              {w.place ? (
                <span>
                  <span aria-hidden className="mr-1">
                    {countryFlag(w.countryCode)}
                  </span>
                  {w.place.name}, {countryName(w.countryCode)}
                </span>
              ) : (
                <CountryLabel code={w.countryCode} />
              )}
              {w.note && <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{w.note}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Landing() {
  return (
    <section className="grid items-center gap-10 py-6 md:grid-cols-2">
      <div className="space-y-5">
        <p className="stamp-title text-sm text-stamp">Your travels, pinned</p>
        <h1 className="text-4xl font-bold leading-tight md:text-5xl">
          Pin where you've been. Dream up where you're going.
        </h1>
        <p className="text-lg text-ink-soft">
          Keep a map of your trips and your wish list, with private notes, and collect a stamp for every
          country you visit.
        </p>
        <a
          href="/auth/login"
          className="inline-block rounded-full bg-sea px-6 py-3 text-lg font-semibold text-white hover:bg-sea-deep"
        >
          Sign in to start
        </a>
        <p className="text-sm text-ink-soft">
          Just places and dates. No real names, document numbers or photos, ever.
        </p>
      </div>
      <div aria-hidden className="grid grid-cols-3 gap-4">
        {['🗼', '🏯', '🗽', '🏝️', '🏔️', '🕌'].map((icon, i) => (
          <div
            key={icon}
            className="flex aspect-square items-center justify-center rounded-xl border-4 border-double border-stamp/60 bg-white/70 text-4xl"
            style={{ transform: `rotate(${[-6, 4, -2, 7, -5, 3][i]}deg)` }}
          >
            {icon}
          </div>
        ))}
      </div>
    </section>
  )
}
