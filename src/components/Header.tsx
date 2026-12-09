import { Link } from '@tanstack/react-router'
import type { Viewer } from '../lib/types'

export function Header({ viewer }: { viewer: Viewer }) {
  return (
    <header className="border-b-2 border-dashed border-ink/15">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold">
          <span aria-hidden className="text-2xl">📍</span>
          <span className="stamp-title text-base text-sea-deep">Pin My Travels</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {viewer.user && (
            <>
              <Link to="/" className="text-ink-soft hover:text-ink" activeOptions={{ exact: true }} activeProps={{ className: 'font-semibold text-ink' }}>
                Map
              </Link>
              <Link to="/passport" className="text-ink-soft hover:text-ink" activeProps={{ className: 'font-semibold text-ink' }}>
                Passport
              </Link>
            </>
          )}
          {viewer.user?.isAdmin && (
            <Link to="/admin/invites" className="text-ink-soft hover:text-ink">
              Invites
            </Link>
          )}
          {viewer.user && (
            <Link to="/account" className="text-ink-soft hover:text-ink" activeProps={{ className: 'font-semibold text-ink' }}>
              @{viewer.user.handle}
            </Link>
          )}
          {viewer.authenticated ? (
            // Plain anchors: these are full page loads that end in a redirect.
            <a href="/auth/logout" className="rounded-full border border-ink/20 px-3 py-1 hover:bg-paper-deep">
              Sign out
            </a>
          ) : (
            <a href="/auth/login" className="rounded-full bg-sea px-4 py-1.5 font-semibold text-white hover:bg-sea-deep">
              Sign in
            </a>
          )}
        </nav>
      </div>
    </header>
  )
}
