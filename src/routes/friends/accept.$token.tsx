import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { PageCard } from '../../components/PageCard'
import { requireAccount } from '../../lib/guards'
import { acceptFriendInviteFn, previewFriendInviteFn } from '../../server/functions/friends'

/** An invite link someone handed over. Asks before becoming friends. */
export const Route = createFileRoute('/friends/accept/$token')({
  beforeLoad: ({ context, location }) => {
    requireAccount(context, location.href)
  },
  loader: ({ params }) => previewFriendInviteFn({ data: { token: params.token } }),
  head: () => ({
    meta: [
      { title: 'Friend invite · Pin My Travels' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: AcceptPage,
})

function AcceptPage() {
  const preview = Route.useLoaderData()
  const { token } = Route.useParams()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!preview) {
    return (
      <PageCard kicker="Friend invite" title="This link doesn't work">
        <p className="text-ink-soft">
          It has expired, was already used, or was copied incompletely. Ask the person who sent it for a new one.
        </p>
        <Link to="/friends" className="atlas-secondary mt-6">Your friends</Link>
      </PageCard>
    )
  }

  const { inviter, status } = preview

  async function accept() {
    setBusy(true)
    setError(null)
    try {
      const { friendId } = await acceptFriendInviteFn({ data: { token } })
      await navigate({ to: '/friends/$friendId', params: { friendId }, replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  if (status === 'own') {
    return (
      <PageCard kicker="Friend invite" title="This is your own link">
        <p className="text-ink-soft">Send it to the friend you want to add. It works once, for the first person who accepts it.</p>
        <Link to="/friends" className="atlas-secondary mt-6">Your friends</Link>
      </PageCard>
    )
  }

  if (status === 'friends') {
    return (
      <PageCard kicker="Friend invite" title={`You're already friends with @${inviter.handle}`}>
        <Link to="/friends/$friendId" params={{ friendId: inviter.id }} className="atlas-primary">
          Compare your maps
        </Link>
      </PageCard>
    )
  }

  return (
    <PageCard kicker="Friend invite" title={`@${inviter.handle} wants to compare maps`}>
      <div className="space-y-5">
        <p className="text-ink-soft">Accept only if you know who this is. If you become friends:</p>
        <ul className="list-disc space-y-1 pl-5 text-ink-soft">
          <li>
            You each see the other's countries and the years of trips that have ended, next to your own.
          </li>
          <li>
            Cities and wish lists stay private unless you choose to show them, separately for each friend.
          </li>
          <li>Never notes, trip titles, exact dates, home countries, or trips under way or still to come.</li>
          <li>There are no messages. Either of you can end the friendship at any time.</li>
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={accept} disabled={busy} className="atlas-primary disabled:opacity-50">
            {busy ? 'Accepting…' : 'Accept'}
          </button>
          <Link to="/" className="atlas-secondary">Not now</Link>
        </div>
        {error && <p role="alert" className="text-sm text-stamp">{error}</p>}
      </div>
    </PageCard>
  )
}
