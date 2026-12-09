import { useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { HANDLE_MAX_LENGTH, HANDLE_MIN_LENGTH, validateHandle } from '../lib/handle'
import { checkHandleFn, getSignupInfoFn, signUpFn } from '../server/functions/signup'

export const Route = createFileRoute('/signup')({
  validateSearch: (search: Record<string, unknown>): { invite?: string } => ({
    invite: typeof search.invite === 'string' ? search.invite : undefined,
  }),
  beforeLoad: ({ context, location }) => {
    if (!context.authenticated) {
      throw redirect({ to: '/auth/login', search: { returnTo: location.href }, reloadDocument: true })
    }
    if (context.user) throw redirect({ to: '/' })
  },
  loader: () => getSignupInfoFn(),
  component: SignupPage,
})

type Status =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'ok' }
  | { kind: 'error'; message: string }

function SignupPage() {
  const { needsInvite, subject } = Route.useLoaderData()
  const { invite } = Route.useSearch()
  const [handle, setHandle] = useState('')
  const [inviteCode, setInviteCode] = useState(invite ?? '')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!handle.trim()) return setStatus({ kind: 'idle' })
    const local = validateHandle(handle)
    if (!local.valid) return setStatus({ kind: 'error', message: local.reason })
    setStatus({ kind: 'checking' })
    const t = setTimeout(async () => {
      try {
        const res = await checkHandleFn({ data: { handle } })
        setStatus(res.available ? { kind: 'ok' } : { kind: 'error', message: res.reason ?? 'Not available.' })
      } catch {
        setStatus({ kind: 'idle' })
      }
    }, 300)
    return () => clearTimeout(t)
  }, [handle])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const { next } = await signUpFn({ data: { handle, inviteCode: needsInvite ? inviteCode : undefined } })
      window.location.assign(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setSubmitting(false)
    }
  }

  const canSubmit = status.kind === 'ok' && (!needsInvite || inviteCode.trim()) && !submitting

  return (
    <div className="mx-auto max-w-md rounded-2xl border-2 border-dashed border-ink/20 bg-white/70 p-8">
      <p className="stamp-title text-sm text-stamp">New traveler</p>
      <h1 className="mt-1 text-2xl font-bold">Pick a handle</h1>
      <p className="mt-2 text-sm text-ink-soft">
        This is the only name the app shows. Use a nickname, not your real name.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-5">
        <label className="block">
          <span className="text-sm font-semibold">Handle</span>
          <div className="mt-1 flex items-center rounded-lg border border-ink/25 bg-white focus-within:border-sea">
            <span className="pl-3 text-ink-soft">@</span>
            <input
              className="w-full rounded-lg bg-transparent px-2 py-2 outline-none"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              maxLength={HANDLE_MAX_LENGTH}
              autoComplete="off"
              autoFocus
              required
            />
          </div>
          <span className="mt-1 block min-h-5 text-xs">
            {status.kind === 'idle' && (
              <span className="text-ink-soft">
                {HANDLE_MIN_LENGTH} to {HANDLE_MAX_LENGTH} letters, numbers, hyphens or underscores.
              </span>
            )}
            {status.kind === 'checking' && <span className="text-ink-soft">Checking…</span>}
            {status.kind === 'ok' && <span className="text-sea-deep">Available.</span>}
            {status.kind === 'error' && <span className="text-stamp">{status.message}</span>}
          </span>
        </label>

        {needsInvite && (
          <label className="block">
            <span className="text-sm font-semibold">Invite code</span>
            <input
              className="mt-1 w-full rounded-lg border border-ink/25 bg-white px-3 py-2 font-mono outline-none focus:border-sea"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="abcd-efgh-jkmn"
              autoComplete="off"
              required
            />
            <span className="mt-1 block text-xs text-ink-soft">Sign-up is by invitation for now.</span>
          </label>
        )}

        {error && <p className="rounded-lg bg-stamp/10 px-3 py-2 text-sm text-stamp">{error}</p>}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full rounded-full bg-sea px-4 py-2.5 font-semibold text-white hover:bg-sea-deep disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Creating your account…' : 'Create my account'}
        </button>
      </form>

      {needsInvite && (
        <details className="mt-6 text-xs text-ink-soft">
          <summary className="cursor-pointer">Setting up this server?</summary>
          <p className="mt-2">
            To make yourself an administrator, add this to <code>ADMIN_SUBJECTS</code> and restart:
          </p>
          <code className="mt-1 block break-all rounded bg-paper-deep px-2 py-1">{subject}</code>
        </details>
      )}
    </div>
  )
}
