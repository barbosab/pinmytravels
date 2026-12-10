import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { PageCard } from '../../components/PageCard'
import { formatDay as day } from '../../lib/dates'
import { INVITE_DAYS, MAX_OPEN_INVITES } from '../../lib/friends'
import { requireAccount } from '../../lib/guards'
import { cancelFriendInviteFn, createFriendInviteFn, listFriendsFn } from '../../server/functions/friends'

export const Route = createFileRoute('/friends/')({
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  loader: () => listFriendsFn(),
  head: () => ({ meta: [{ title: 'Friends · Pin My Travels' }] }),
  component: FriendsPage,
})

function FriendsPage() {
  const { friends, invites } = Route.useLoaderData()
  return (
    <PageCard kicker="Travel friends" title="Friends">
      <div className="space-y-8">
        <p className="text-ink-soft">
          Put your map next to a friend's and see where you've both been. You add a friend by giving them an
          invite link yourself, in a message or in person: nobody can find you in the app, and friends can't
          send you anything. A friend sees the countries and years of your trips that have ended. For each
          friend you choose whether they also see your cities and wish list.
        </p>

        <section>
          <h2 className="font-semibold">Your friends</h2>
          {friends.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">No friends yet. Invite someone below.</p>
          ) : (
            <ul className="mt-2">
              {friends.map((f) => (
                <li key={f.id}>
                  <Link to="/friends/$friendId" params={{ friendId: f.id }} className="atlas-entry">
                    <span className="font-display text-2xl leading-tight [overflow-wrap:anywhere]">@{f.handle}</span>
                    <p className="mt-1 text-sm text-ink-soft">Friends since {day(f.since)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <InviteSection invites={invites} />
      </div>
    </PageCard>
  )
}

function InviteSection({ invites }: { invites: { id: string; createdAt: string; expiresAt: string }[] }) {
  const router = useRouter()
  const [made, setMade] = useState<{ link: string; expiresAt: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await router.invalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const create = () =>
    run(async () => {
      const { token, expiresAt } = await createFriendInviteFn()
      setMade({ link: `${window.location.origin}/friends/accept/${token}`, expiresAt })
      setCopied(false)
    })

  async function copy() {
    if (!made) return
    await navigator.clipboard.writeText(made.link)
    setCopied(true)
  }

  return (
    <section>
      <h2 className="font-semibold">Invite a friend</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Each link works once, for one person, for {INVITE_DAYS} days. Send it only to someone you know.
      </p>
      {made ? (
        <div className="mt-3 space-y-2 rounded-xl border border-ink/15 bg-white/80 p-4">
          <div className="flex flex-wrap gap-2">
            <input
              readOnly
              value={made.link}
              aria-label="Invite link"
              className="min-w-0 flex-1 rounded-lg border border-ink/25 bg-paper px-3 py-2 font-mono text-sm"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button onClick={copy} className="rounded-full bg-sea px-4 py-2 text-sm font-semibold text-white hover:bg-sea-deep">
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <p className="text-sm text-ink-soft">
            Copy it now: it isn't shown again. It works until {day(made.expiresAt)}.
          </p>
        </div>
      ) : (
        <button
          onClick={create}
          disabled={busy || invites.length >= MAX_OPEN_INVITES}
          className="atlas-primary mt-3 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Make an invite link
        </button>
      )}
      {made && (
        <button onClick={() => setMade(null)} className="mt-2 text-sm text-sea-deep underline underline-offset-4">
          Done
        </button>
      )}

      {invites.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">Links waiting to be used</h3>
          <ul className="mt-1 divide-y divide-ink/10 text-sm">
            {invites.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1.5">
                <span className="text-ink-soft">
                  Made {day(inv.createdAt)} · works until {day(inv.expiresAt)}
                </span>
                <button
                  disabled={busy}
                  onClick={() => run(() => cancelFriendInviteFn({ data: { id: inv.id } }).then(() => undefined))}
                  className="min-h-11 text-stamp hover:underline disabled:opacity-50"
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
          {invites.length >= MAX_OPEN_INVITES && (
            <p className="mt-1 text-sm text-ink-soft">
              That's {MAX_OPEN_INVITES} links waiting, the most at once. Cancel one to make another.
            </p>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-stamp">{error}</p>}
    </section>
  )
}
