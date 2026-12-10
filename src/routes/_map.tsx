import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, createFileRoute, redirect, useNavigate, useParams, useRouter, useSearch } from '@tanstack/react-router'
import maplibreCss from 'maplibre-gl/dist/maplibre-gl.css?url'
import { Stamp } from '../components/Stamp'
import { buildPassport } from '../lib/passport'
import { CountryLabel, CountrySearch } from '../components/Pickers'
import { TravelMap } from '../components/TravelMap'
import { countryFlag, countryName } from '../lib/countries'
import { capitalize, formatTripDates, isUpcoming } from '../lib/dates'
import { useToday } from '../lib/use-today'
import { PIN_COLOR, STATUS_COLOR, STATUS_LABEL, countryVisits, summarize, type CountryStatus } from '../lib/map-summary'
import type { TravelData, TripView, WishView } from '../lib/travel'
import { createWishFn, deleteWishFn, getTravelFn } from '../server/functions/travel'

export const Route = createFileRoute('/_map')({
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

function Dashboard({ data, serverToday }: { data: TravelData; serverToday: string }) {
  const { user } = Route.useRouteContext()
  const today = useToday(serverToday)
  const navigate = useNavigate()
  const home = user?.homeCountry ?? null
  const summary = useMemo(() => summarize(data, today, home), [data, today, home])
  const fills = useMemo(
    () => Object.fromEntries(Object.entries(summary.statuses).map(([c, s]) => [c, STATUS_COLOR[s]])),
    [summary.statuses],
  )
  const pins = useMemo(() => summary.pins.map((p) => ({ ...p, color: PIN_COLOR[p.kind] })), [summary.pins])
  const tripCountries = useMemo(() => new Set(data.trips.flatMap((t) => t.countries)), [data.trips])
  // On /countries/<code>, the country in the address. It zooms in only when
  // there are trips there to see; otherwise its page is the world map with
  // the country picked.
  const code = (useParams({ strict: false }) as { code?: string }).code ?? null
  const onlyApproximate = useSearch({ strict: false, select: (s) => (s as { dates?: string }).dates === 'approximate' })
  const focus = code && tripCountries.has(code) ? code : null
  const [picked, setPicked] = useState<string | null>(null)
  // Coming back out to the world keeps the country picked.
  useEffect(() => {
    if (code) setPicked(code)
  }, [code])
  const mapFrame = useRef<HTMLDivElement>(null)
  const finder = useRef<HTMLDivElement>(null)
  const panelHeading = useRef<HTMLHeadingElement>(null)
  const focusPanel = useRef(false)
  // Whether the open panel came from the finder. Closing it returns focus
  // there only then: focusing a text box after a tap on the map would open
  // a phone's keyboard.
  const fromFinder = useRef(false)
  const selected = picked ?? code
  const panelCountry = selected !== focus ? selected : null
  useEffect(() => {
    if (focusPanel.current) {
      panelHeading.current?.focus()
      focusPanel.current = false
    }
  }, [selected])

  function findCountry(next: string) {
    fromFinder.current = true
    if (next === selected) panelHeading.current?.focus()
    else focusPanel.current = true
    select(next)
  }

  const empty = data.trips.length === 0 && data.wishes.length === 0

  function select(next: string | null) {
    setPicked(next)
    // A selection previews a country in the current camera position. Only
    // "View trips" navigates into a country's map.
    if (code && !focus) void navigate({ to: '/' })
  }

  function closePanel() {
    // Move focus only when it was in the panel (or nowhere, as after a click
    // in Safari). An Escape typed elsewhere, like the search box, leaves it.
    const active = document.activeElement
    const inPanel = !active || active === document.body || panelHeading.current?.closest('section')?.contains(active)
    select(focus)
    if (inPanel) {
      if (fromFinder.current) finder.current?.querySelector('input')?.focus()
      else mapFrame.current?.querySelector('canvas')?.focus({ preventScroll: true })
    }
    fromFinder.current = false
  }

  return (
    <section className="space-y-6">
      <div className={focus ? 'grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2.3fr)]' : 'space-y-5'}>
        {focus ? (
          <CountryHeader code={focus} status={summary.statuses[focus]} data={data} today={today} home={home} />
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="atlas-title">@{user?.handle}'s travels</h1>
              <p className="mt-2 text-ink-soft">
                {count(summary.visitedCountries.length, 'country', 'countries')} visited ·{' '}
                {count(data.trips.length, 'trip', 'trips')} · {count(data.wishes.length, 'wish', 'wishes')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/trips/new" className="atlas-primary">Add a trip</Link>
              <Link to="/wishes/new" className="atlas-secondary">Add a wish</Link>
            </div>
          </div>
        )}
        <div className="min-w-0">
          <div ref={mapFrame} className="relative">
            <TravelMap
              fills={fills}
              pins={pins}
              selected={selected}
              onSelect={(next) => {
                fromFinder.current = false
                select(next)
              }}
              focus={focus}
              label={focus ? `Map of your travels in ${countryName(focus)}` : 'World map of your travels'}
            />
            {panelCountry && (
              <div className="pointer-events-none md:absolute md:inset-3">
                <CountryPanel
                  key={panelCountry}
                  code={panelCountry}
                  status={summary.statuses[panelCountry]}
                  data={data}
                  today={today}
                  headingRef={panelHeading}
                  onClose={closePanel}
                />
              </div>
            )}
          </div>
          <Legend home={Boolean(home)} />
        </div>
      </div>

      {focus ? <CountryTrips code={focus} data={data} today={today} /> : (
        <>
          <div ref={finder} className="max-w-md">
            <CountrySearch label="Find a country on the map" onPick={findCountry} />
          </div>
          {empty ? (
            <div className="border-t border-ink/25 py-5">
              <p className="stamp-title text-sm text-stamp">Blank map</p>
              <p className="mt-2 text-ink-soft">
                Add a trip you've taken, or click a country on the map to start.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <TripList trips={data.trips} today={today} onlyApproximate={onlyApproximate} />
              <WishList wishes={data.wishes} />
            </div>
          )}
        </>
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
    <ul className="flex flex-wrap gap-x-4 gap-y-1 border-b border-ink/20 py-2.5 text-xs text-ink-soft">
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
  headingRef,
}: {
  code: string
  status: CountryStatus | undefined
  data: TravelData
  today: string
  onClose: () => void
  headingRef: React.Ref<HTMLHeadingElement>
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const visits = countryVisits(data.trips, code, today)
  const [busy, setBusy] = useState(false)
  const countryWish = data.wishes.find((w) => w.countryCode === code && !w.place)

  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      // A control that used the Escape itself (like the search list) prevents its default.
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      onClose()
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [onClose])

  async function toggleWish() {
    setBusy(true)
    setError(null)
    try {
      if (countryWish) await deleteWishFn({ data: { id: countryWish.id } })
      else await createWishFn({ data: { countryCode: code } })
      await router.invalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const when = (t: TripView) => formatTripDates(t.startOn, null, t.precision, t.approximate)
  const { first, last, next } = visits

  return (
    <section aria-labelledby="selected-country" className="country-panel pointer-events-auto border border-ink/20 bg-paper p-4 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="selected-country" ref={headingRef} tabIndex={-1} className="font-display text-2xl leading-tight [overflow-wrap:anywhere]">
            <span aria-hidden className="mr-2">{countryFlag(code)}</span>
            {countryName(code)}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {status ? STATUS_LABEL[status] : 'Not on your map yet'}
            {status === 'home' && !visits.trips && ' · Add trips to cities here too'}
          </p>
        </div>
        <button type="button" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded text-2xl text-ink-soft hover:bg-paper-deep" aria-label="Close country details">
          ×
        </button>
      </div>
      {visits.trips > 0 ? (
        <>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            <dt className="text-ink-soft">Trips</dt>
            <dd>{visits.trips}</dd>
            {first && last && first !== last ? (
              <>
                <dt className="text-ink-soft">First visit</dt>
                <dd>{when(first)}</dd>
                <dt className="text-ink-soft">Last visit</dt>
                <dd>{when(last)}</dd>
              </>
            ) : first ? (
              <>
                <dt className="text-ink-soft">Visited</dt>
                <dd>{when(first)}</dd>
              </>
            ) : next ? (
              <>
                <dt className="text-ink-soft">Next trip</dt>
                <dd>{when(next)}</dd>
              </>
            ) : null}
          </dl>
          <div className="mt-3">
            <Link to="/countries/$code" params={{ code }} className="atlas-primary">View trips</Link>
          </div>
        </>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link to="/trips/new" search={{ country: code }} className="atlas-primary">Add a trip here</Link>
          {(status !== 'home' || countryWish) && (
            <button type="button" disabled={busy} onClick={toggleWish} className="min-h-11 text-sm text-sea-deep underline underline-offset-4">
              {busy ? 'Updating…' : countryWish ? 'Remove from wish list' : 'Add to wish list'}
            </button>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-stamp">{error}</p>}
    </section>
  )
}

/**
 * All trips, or (`onlyApproximate`, /?dates=approximate) just the ones whose
 * dates are a guess, so they're quick to find once the real dates turn up.
 * The filter links keep the scroll position: the list changes in place, under them.
 */
function TripList({ trips, today, onlyApproximate }: { trips: TripView[]; today: string; onlyApproximate: boolean }) {
  const approximate = trips.filter((t) => t.approximate)
  const shown = onlyApproximate ? approximate : trips
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="stamp-title text-sm text-stamp">{onlyApproximate ? 'Trips with approximate dates' : 'Trips'}</h2>
        {onlyApproximate ? (
          <Link to="/" resetScroll={false} className="text-sm text-sea-deep underline underline-offset-4">Show all trips</Link>
        ) : (
          approximate.length > 0 && (
            <Link to="/" search={{ dates: 'approximate' }} resetScroll={false} className="text-sm text-sea-deep underline underline-offset-4">
              Approximate dates ({approximate.length})
            </Link>
          )
        )}
      </div>
      {trips.length === 0 && <p className="text-sm text-ink-soft">No trips yet.</p>}
      {onlyApproximate && (
        <p className="text-sm text-ink-soft">
          {approximate.length
            ? 'Open a trip to put in its real dates and untick "These dates are a guess".'
            : 'None left: every trip has its real dates.'}
        </p>
      )}
      <ul>
        {newestFirst(shown, today).map((t) => (
          <li key={t.id}>
            <TripCard trip={t} today={today} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Upcoming trips first, soonest first; then past trips, most recent first. */
function newestFirst(trips: TripView[], today: string): TripView[] {
  const upcoming = trips.filter((t) => isUpcoming(t.startOn, today)).reverse()
  const past = trips.filter((t) => !isUpcoming(t.startOn, today))
  return [...upcoming, ...past]
}

function UpcomingBadge() {
  return (
    <span className="mt-2 inline-block rounded-full bg-sun/20 px-2 py-0.5 text-xs text-[#9a6213]">Upcoming</span>
  )
}

/**
 * A trip in a list. Within a country (`country`), it names the places there
 * and mentions the trip's other countries after them.
 */
function TripCard({ trip: t, today, country }: { trip: TripView; today: string; country?: string }) {
  const places = country ? t.places.filter((p) => p.countryCode === country) : t.places
  const others = country ? t.countries.filter((c) => c !== country) : []
  return (
    <Link
      to="/trips/$tripId"
      params={{ tripId: t.id }}
      className="atlas-entry"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-display text-2xl leading-tight">{t.title || t.countries.map(countryName).join(', ')}</span>
        <span className="font-stamp text-xs text-ink-soft">{formatTripDates(t.startOn, t.endOn, t.precision, t.approximate)}</span>
      </div>
      <p className="mt-1 text-sm">
        {!country && <span aria-hidden>{t.countries.map(countryFlag).join(' ')}</span>}
        {places.length > 0 && (
          <span className={country ? '' : 'ml-2 text-ink-soft'}>{places.map((p) => p.name).join(', ')}</span>
        )}
      </p>
      {others.length > 0 && (
        <p className="mt-1 text-sm text-ink-soft">
          Also {others.map((c) => `${countryFlag(c)} ${countryName(c)}`.trim()).join(', ')}
        </p>
      )}
      {isUpcoming(t.startOn, today) && <UpcomingBadge />}
    </Link>
  )
}

function CountryHeader({ code, status, data, today, home }: {
  code: string
  status: CountryStatus | undefined
  data: TravelData
  today: string
  home: string | null
}) {
  const trips = data.trips.filter((t) => t.countries.includes(code))
  const places = new Set(trips.flatMap((t) => t.places.filter((p) => p.countryCode === code).map((p) => p.id)))
  const stamp = useMemo(() => buildPassport('', data.trips, today, 'owner', home).stamps
    .filter((s) => s.countryCode === code).at(-1), [data.trips, today, home, code])
  return (
    <div className="min-w-0">
      <Link to="/" className="text-sm text-sea-deep underline underline-offset-4">← World map</Link>
      <div className="mt-4 flex items-center justify-between gap-3 md:flex-col md:items-start">
        <div className="min-w-0">
          {status && <p className="stamp-title text-xs text-stamp">{STATUS_LABEL[status]}</p>}
          <h1 className="atlas-title mt-1">{countryName(code)}</h1>
          <p className="mt-2 text-ink-soft">
            {count(trips.length, 'trip', 'trips')}
            {places.size > 0 && ` · ${count(places.size, 'place', 'places')}`}
          </p>
        </div>
        {stamp && (
          <div className="w-20 shrink-0 -rotate-6 md:my-1 md:w-28">
            <Stamp countryCode={code} dateLabel={stamp.dateLabel} seed={stamp.seed} />
          </div>
        )}
      </div>
      <Link to="/trips/new" search={{ country: code }} className="atlas-primary mt-4">Add a trip here</Link>
    </div>
  )
}

/** Below the zoomed-in map: the one trip there in full, or all of them as a list. */
function CountryTrips({ code, data, today }: { code: string; data: TravelData; today: string }) {
  const trips = newestFirst(
    data.trips.filter((t) => t.countries.includes(code)),
    today,
  )
  const wishes = data.wishes.filter((w) => w.countryCode === code)
  return (
    <div className={wishes.length ? 'grid gap-6 lg:grid-cols-2' : 'block'}>
      <div className="space-y-3">
        <h2 className="stamp-title text-sm text-stamp">{trips.length === 1 ? 'Your trip here' : 'Trips here'}</h2>
        {trips.length === 1 ? (
          <TripDetail trip={trips[0]!} code={code} today={today} />
        ) : (
          <ul>
            {trips.map((t) => (
              <li key={t.id}>
                <TripCard trip={t} today={today} country={code} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {wishes.length > 0 && <WishList wishes={wishes} title="On your wish list here" />}
    </div>
  )
}

/** A country's only trip, shown whole: where you went there, the rest of the route, your notes. */
function TripDetail({ trip: t, code, today }: { trip: TripView; code: string; today: string }) {
  const places = t.places.filter((p) => p.countryCode === code)
  const others = t.countries.filter((c) => c !== code)
  return (
    <article className="border-b border-ink/20 py-3 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-display text-2xl">{t.title || capitalize(formatTripDates(t.startOn, t.endOn, t.precision, t.approximate))}</h3>
        {t.title && <span className="text-sm text-ink-soft">{formatTripDates(t.startOn, t.endOn, t.precision, t.approximate)}</span>}
      </div>
      {isUpcoming(t.startOn, today) && <UpcomingBadge />}
      {places.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {places.map((p) => (
            <li key={p.id} className="rounded-full bg-paper-deep px-3 py-1">
              {p.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-soft">No cities here yet. Add some to pin them on the map.</p>
      )}
      {others.length > 0 && (
        <p className="mt-3 text-sm text-ink-soft">
          Also on this trip: {others.map((c) => `${countryFlag(c)} ${countryName(c)}`.trim()).join(', ')}
        </p>
      )}
      {t.notes && <p className="mt-3 text-sm whitespace-pre-line">{t.notes}</p>}
      <Link
        to="/trips/$tripId"
        params={{ tripId: t.id }}
        className="mt-4 inline-block text-sm text-sea-deep underline"
      >
        Edit trip
      </Link>
    </article>
  )
}

function WishList({ wishes, title = 'Wish list' }: { wishes: WishView[]; title?: string }) {
  return (
    <div className="space-y-3">
      <h2 className="stamp-title text-sm text-stamp">{title}</h2>
      {wishes.length === 0 && <p className="text-sm text-ink-soft">Nothing on your wish list yet.</p>}
      <ul>
        {wishes.map((w) => (
          <li key={w.id}>
            <Link
              to="/wishes/$wishId"
              params={{ wishId: w.id }}
              className="atlas-entry"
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
    <section className="grid items-center gap-8 py-4 md:grid-cols-[1.1fr_1fr] md:gap-14 md:py-12">
      <div className="space-y-5">
        <p className="stamp-title text-sm text-stamp">Your travels, pinned</p>
        <h1 className="atlas-headline">
          Pin where you’ve been. <em className="text-sea-deep">Dream up</em> where you’re going.
        </h1>
        <p className="text-lg text-ink-soft">
          Keep a map of your trips and your wish list, with private notes, and collect a stamp for every
          country you visit.
        </p>
        <a
          href="/auth/login"
          className="atlas-primary"
        >
          Sign in to start
        </a>
        <p className="text-sm text-ink-soft">
          Just places and dates. No real names, document numbers or photos, ever.
        </p>
      </div>
      <div aria-hidden="true" className="stamp-preview">
        <div className="passport-paper sample-page">
          <p className="stamp-title border-b border-ink/20 pb-2 text-xs text-ink-soft">Passport of travels</p>
          <div className="grid grid-cols-2 items-center gap-3 pt-4">
            {[
              { countryCode: 'IT', dateLabel: 'MAY 2025', seed: 32 },
              { countryCode: 'JP', dateLabel: 'OCT 2024', seed: 11 },
              { countryCode: 'PT', dateLabel: 'JUN 2023', seed: 49 },
              { countryCode: 'MA', dateLabel: 'MAR 2022', seed: 26 },
            ].map((stamp, i) => (
              <div key={stamp.countryCode} style={{ transform: `rotate(${[-8, 5, 4, -7][i]}deg)` }}>
                <Stamp {...stamp} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
