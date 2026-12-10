import { useMemo, useState } from 'react'
import { Link, createFileRoute, notFound, useNavigate, useRouter } from '@tanstack/react-router'
import maplibreCss from 'maplibre-gl/dist/maplibre-gl.css?url'
import { TravelMap, type MapPin } from '../../components/TravelMap'
import { countryFlag, countryName, isCountryCode } from '../../lib/countries'
import { formatDay } from '../../lib/dates'
import {
  overlap,
  shareableTravels,
  type CommonCountry,
  type OverlapKind,
  type PinOwner,
  type ShareSettings,
} from '../../lib/friends'
import { requireAccount } from '../../lib/guards'
import { useToday } from '../../lib/use-today'
import { getFriendFn, removeFriendFn, setFriendSharingFn } from '../../server/functions/friends'
import { getTravelFn } from '../../server/functions/travel'

interface FriendSearch {
  /** A country to zoom into, lower case: ?country=jp. */
  country?: string
}

/** Your map and a friend's, laid over each other. */
export const Route = createFileRoute('/friends/$friendId')({
  validateSearch: (search: Record<string, unknown>): FriendSearch =>
    typeof search.country === 'string' && isCountryCode(search.country.toUpperCase())
      ? { country: search.country.toLowerCase() }
      : {},
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  loader: async ({ params }) => {
    const [page, travel] = await Promise.all([getFriendFn({ data: { friendId: params.friendId } }), getTravelFn()])
    if (!page) throw notFound()
    return { page, travel, today: new Date().toISOString().slice(0, 10) }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `You and @${loaderData.page.friend.handle} · Pin My Travels` : 'Pin My Travels' }],
    links: [{ rel: 'stylesheet', href: maplibreCss }],
  }),
  component: FriendPage,
})

const KIND_COLOR: Record<OverlapKind, string> = {
  both: '#4f8a78',
  me: '#8fa9cf',
  them: '#e0b46e',
  wish: '#d99786',
}
const PIN_COLOR: Record<PinOwner, string> = { both: '#192f37', me: '#26476e', them: '#9a6213' }

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

function FriendPage() {
  const { page, travel, today: serverToday } = Route.useLoaderData()
  const { country } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const today = useToday(serverToday)
  const { friend } = page
  const handle = `@${friend.handle}`

  const mine = useMemo(
    () => shareableTravels(travel, { today, mode: 'owner', cities: true, wishes: true }),
    [travel, today],
  )
  const o = useMemo(() => overlap(mine, friend), [mine, friend])
  const fills = useMemo(
    () => Object.fromEntries(Object.entries(o.statuses).map(([c, k]) => [c, KIND_COLOR[k]])),
    [o.statuses],
  )
  const pins = useMemo<MapPin[]>(() => o.pins.map((p) => ({ ...p, color: PIN_COLOR[p.owner] })), [o.pins])
  const focusCode = country?.toUpperCase() ?? null
  const focus = focusCode && o.statuses[focusCode] ? focusCode : null
  const between = Object.values(o.statuses).filter((k) => k !== 'wish').length

  function select(code: string | null) {
    void navigate({
      search: code && o.statuses[code] ? { country: code.toLowerCase() } : {},
      resetScroll: false,
    })
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link to="/friends" className="text-sm text-sea-deep underline underline-offset-4">← Friends</Link>
          <h1 className="atlas-title mt-3 [overflow-wrap:anywhere]">You and {handle}</h1>
          <p className="mt-2 text-ink-soft">
            {count(o.common.length, 'country', 'countries')} in common · {between} between you
            {o.bothWish.length > 0 && ` · ${count(o.bothWish.length, 'country', 'countries')} you both want to visit`}
          </p>
        </div>
      </div>

      <div>
        <TravelMap
          fills={fills}
          pins={pins}
          selected={focus}
          onSelect={select}
          focus={focus}
          label={focus ? `Your travels and ${handle}'s in ${countryName(focus)}` : `World map of your travels and ${handle}'s`}
        />
        <Legend handle={handle} wishes={Boolean(friend.wishes)} cities={Boolean(friend.places)} />
      </div>

      {focus && <CountryDetail code={focus} kind={o.statuses[focus]!} o={o} mine={mine} theirs={friend} handle={handle} />}

      <div className="grid gap-6 md:grid-cols-2">
        <CountryList title="Been there, both of you" empty="No countries in common yet.">
          {o.common.map((c) => (
            <CommonItem key={c.code} c={c} handle={handle} />
          ))}
        </CountryList>
        {friend.wishes && (
          <CountryList title="You both want to go" empty="Nothing on both of your wish lists yet.">
            {o.bothWish.map((code) => (
              <CountryItem key={code} code={code} />
            ))}
          </CountryList>
        )}
        <CountryList title={`Only ${handle}`} empty={`Nowhere ${handle} has been that you haven't.`}>
          {o.onlyThem.map((code) => (
            <CountryItem key={code} code={code} />
          ))}
        </CountryList>
        <CountryList title="Only you" empty={`Nowhere you've been that ${handle} hasn't.`}>
          {o.onlyMe.map((code) => (
            <CountryItem key={code} code={code} />
          ))}
        </CountryList>
      </div>

      <SharingSection friendId={friend.id} handle={handle} since={page.since} yours={page.yourSharing} theirs={friend} />
    </section>
  )
}

function Legend({ handle, wishes, cities }: { handle: string; wishes: boolean; cities: boolean }) {
  const items: [string, string][] = [
    [KIND_COLOR.both, 'Both of you'],
    [KIND_COLOR.me, 'Only you'],
    [KIND_COLOR.them, `Only ${handle}`],
  ]
  if (wishes) items.push([KIND_COLOR.wish, 'You both want to go'])
  return (
    <div className="border-b border-ink/20 py-2.5 text-xs text-ink-soft">
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {items.map(([color, label]) => (
          <li key={label} className="flex items-center gap-2">
            <span aria-hidden className="inline-block h-3 w-5 rounded-sm" style={{ background: color }} />
            {label}
          </li>
        ))}
      </ul>
      <p className="mt-1">
        {cities
          ? 'Dots are cities: dark for both of you, blue for you, amber for them.'
          : `Cities appear here if ${handle} chooses to show you theirs.`}
      </p>
    </div>
  )
}

function CountryList({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div className="space-y-2">
      <h2 className="stamp-title text-sm text-stamp [overflow-wrap:anywhere]">
        {title} <span className="text-ink-soft">({children.length})</span>
      </h2>
      {children.length === 0 ? <p className="text-sm text-ink-soft">{empty}</p> : <ul>{children}</ul>}
    </div>
  )
}

/** A country in a list; opening it zooms the map there. */
function CountryItem({ code, children }: { code: string; children?: React.ReactNode }) {
  return (
    <li>
      <Link from={Route.fullPath} search={{ country: code.toLowerCase() }} className="atlas-entry !py-2">
        <span>
          <span aria-hidden className="mr-2">{countryFlag(code)}</span>
          {countryName(code)}
        </span>
        {children}
      </Link>
    </li>
  )
}

function CommonItem({ c, handle }: { c: CommonCountry; handle: string }) {
  return (
    <CountryItem code={c.code}>
      <p className="mt-0.5 text-sm text-ink-soft">
        You {c.myYears.join(', ')} · {handle} {c.theirYears.join(', ')}
      </p>
    </CountryItem>
  )
}

function CountryDetail({
  code,
  kind,
  o,
  mine,
  theirs,
  handle,
}: {
  code: string
  kind: OverlapKind
  o: ReturnType<typeof overlap>
  mine: ReturnType<typeof shareableTravels>
  theirs: ReturnType<typeof shareableTravels>
  handle: string
}) {
  const myYears = mine.countries.find((c) => c.code === code)?.years
  const theirYears = theirs.countries.find((c) => c.code === code)?.years
  const here = o.pins.filter((p) => p.countryCode === code)
  const cities = (owners: PinOwner[]) => here.filter((p) => owners.includes(p.owner)).map((p) => p.name)
  const label: Record<OverlapKind, string> = {
    both: 'Both of you',
    me: 'Only you',
    them: `Only ${handle}`,
    wish: 'You both want to go',
  }
  const rows: [string, string | undefined, string[]][] = [
    ['You', myYears?.join(', '), cities(['me', 'both'])],
    [handle, theirYears?.join(', '), cities(['them', 'both'])],
  ]
  return (
    <section aria-labelledby="overlap-country" className="border border-ink/20 bg-paper p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <p className="stamp-title text-xs text-stamp">{label[kind]}</p>
          <h2 id="overlap-country" className="font-display text-2xl leading-tight">
            <span aria-hidden className="mr-2">{countryFlag(code)}</span>
            {countryName(code)}
          </h2>
        </div>
        <Link from={Route.fullPath} search={{}} resetScroll={false} className="text-sm text-sea-deep underline underline-offset-4">
          Back to the world
        </Link>
      </div>
      {kind === 'wish' ? (
        <p className="mt-2 text-sm text-ink-soft">On both of your wish lists, and neither of you has been yet.</p>
      ) : (
        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          {rows.map(([who, years, names]) => (
            <div key={who} className="contents">
              <dt className="text-ink-soft [overflow-wrap:anywhere]">{who}</dt>
              <dd>
                {years ?? 'Not yet'}
                {names.length > 0 && <span className="block text-ink-soft">{names.join(', ')}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

function SharingSection({
  friendId,
  handle,
  since,
  yours,
  theirs,
}: {
  friendId: string
  handle: string
  since: string
  yours: ShareSettings
  theirs: { places: unknown; wishes: unknown }
}) {
  const router = useRouter()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const theyShow = ['countries and years', theirs.places ? 'cities' : null, theirs.wishes ? 'wish list' : null]
    .filter(Boolean)
    .join(', ')

  async function save(next: ShareSettings) {
    setBusy(true)
    setError(null)
    try {
      await setFriendSharingFn({ data: { friendId, ...next } })
      await router.invalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!window.confirm(`Remove ${handle}? You both stop seeing each other's travels. To be friends again, one of you needs a new invite link.`)) return
    setBusy(true)
    setError(null)
    try {
      await removeFriendFn({ data: { friendId } })
      await navigate({ to: '/friends', replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  return (
    <section className="max-w-2xl space-y-4 border-t border-ink/25 pt-5">
      <div>
        <h2 className="font-semibold [overflow-wrap:anywhere]">What {handle} sees of you</h2>
        <p className="mt-1 text-sm text-ink-soft">
          The countries and years of your trips that have ended, always. Never notes, titles, exact dates, your
          home country, or trips under way or still to come.
        </p>
        <fieldset disabled={busy} className="mt-3 space-y-2">
          <legend className="sr-only">Also show {handle}</legend>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={yours.cities}
              onChange={(e) => save({ ...yours, cities: e.target.checked })}
            />
            <span>Your cities on those trips</span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={yours.wishes}
              onChange={(e) => save({ ...yours, wishes: e.target.checked })}
            />
            <span>Your wish list (without its notes)</span>
          </label>
        </fieldset>
      </div>
      <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">
        {handle} shows you: {theyShow}. Friends since {formatDay(since)}.
      </p>
      <button
        onClick={remove}
        disabled={busy}
        className="rounded-full border border-stamp/40 px-4 py-1.5 text-sm text-stamp hover:bg-stamp/10 disabled:opacity-50"
      >
        Remove {handle}
      </button>
      {error && <p role="alert" className="text-sm text-stamp">{error}</p>}
    </section>
  )
}
