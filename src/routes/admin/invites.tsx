import { useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { createInviteFn, listInvitesFn, revokeInviteFn } from '../../server/functions/invites'

export const Route = createFileRoute('/admin/invites')({
  beforeLoad: ({ context, location }) => {
    if (!context.authenticated) {
      throw redirect({ to: '/auth/login', search: { returnTo: location.href }, reloadDocument: true })
    }
    if (!context.user?.isAdmin) throw redirect({ to: '/' })
  },
  loader: () => listInvitesFn(),
  component: InvitesPage,
})

function inviteLink(code: string): string {
  return `${window.location.origin}/signup?invite=${code}`
}

function InvitesPage() {
  const invites = Route.useLoaderData()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  async function create() {
    setBusy(true)
    try {
      await createInviteFn()
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function revoke(code: string) {
    await revokeInviteFn({ data: { code } })
    await router.invalidate()
  }

  async function copy(code: string) {
    await navigator.clipboard.writeText(inviteLink(code))
    setCopied(code)
    setTimeout(() => setCopied(null), 1500)
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Invites</h1>
          <p className="text-sm text-ink-soft">Each code lets one person create an account.</p>
        </div>
        <button
          onClick={create}
          disabled={busy}
          className="rounded-full bg-sea px-4 py-2 font-semibold text-white hover:bg-sea-deep disabled:opacity-50"
        >
          New invite
        </button>
      </div>

      {invites.length === 0 ? (
        <p className="text-ink-soft">No invites yet.</p>
      ) : (
        <ul className="divide-y divide-ink/10 rounded-2xl border border-ink/15 bg-white/70">
          {invites.map((inv) => (
            <li key={inv.code} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <code className="font-mono text-base">{inv.display}</code>
                <p className="text-xs text-ink-soft">
                  {new Date(inv.createdAt).toLocaleDateString()} ·{' '}
                  {inv.status === 'used' ? `used${inv.usedBy ? ` by @${inv.usedBy}` : ''}` : inv.status}
                </p>
              </div>
              {inv.status === 'unused' && (
                <div className="flex gap-2 text-sm">
                  <button onClick={() => copy(inv.code)} className="rounded-full border border-ink/20 px-3 py-1 hover:bg-paper-deep">
                    {copied === inv.code ? 'Copied' : 'Copy link'}
                  </button>
                  <button onClick={() => revoke(inv.code)} className="rounded-full border border-stamp/40 px-3 py-1 text-stamp hover:bg-stamp/10">
                    Revoke
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
