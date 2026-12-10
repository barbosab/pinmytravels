import { Link, useLocation } from '@tanstack/react-router'
import type { Viewer } from '../lib/types'

// Padding gives each link a finger-sized target without spreading them out.
const navLink = 'px-2 py-2.5 text-ink-soft hover:text-ink'

const activeLink = 'font-semibold text-ink underline decoration-stamp decoration-2 underline-offset-8'

export function Header({ viewer }: { viewer: Viewer }) {
  // A country's page (/countries/jp) is still the map.
  const onMap = useLocation({ select: (l) => l.pathname === '/' || l.pathname.startsWith('/countries/') })
  return (
    <header className="border-b border-ink/30">
      {/*
        On a phone the logo and the sign-in button share the top row and the
        page links get a row of their own; from sm up it is all one row.
      */}
      <div
        className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-3 sm:py-4 ${viewer.user ? 'pb-1' : 'pb-3'}`}
      >
        <Link to="/" className="flex items-center gap-1.5 text-lg font-bold whitespace-nowrap sm:gap-2">
          <img src="/favicon.svg" alt="" width="22" height="22" />
          <span className="font-display text-2xl font-normal tracking-tight text-ink">Pin My Travels</span>
        </Link>
        {viewer.user && (
          <nav aria-label="Main navigation" className="order-last -mx-2 flex w-full min-w-0 items-center text-sm sm:order-none sm:mx-0 sm:ml-auto sm:w-auto">
            <Link to="/" className={onMap ? `${navLink} ${activeLink}` : navLink} activeOptions={{ exact: true }}>
              Map
            </Link>
            <Link to="/passport" className={navLink} activeProps={{ className: activeLink }}>
              Passport
            </Link>
            <Link to="/friends" className={navLink} activeProps={{ className: activeLink }}>
              Friends
            </Link>
            {viewer.user.isAdmin && (
              <Link to="/admin/invites" className={navLink} activeProps={{ className: activeLink }}>
                Invites
              </Link>
            )}
            <Link to="/account" className={`${navLink} min-w-0 truncate`} activeProps={{ className: activeLink }}>
              @{viewer.user.handle}
            </Link>
          </nav>
        )}
        {viewer.authenticated ? (
          // Plain anchors: these are full page loads that end in a redirect.
          <a href="/auth/logout" className="rounded-full border border-ink/20 px-3 py-1.5 text-sm whitespace-nowrap hover:bg-paper-deep">
            Sign out
          </a>
        ) : (
          <a href="/auth/login" className="rounded-full bg-sea px-4 py-1.5 text-sm font-semibold whitespace-nowrap text-white hover:bg-sea-deep">
            Sign in
          </a>
        )}
      </div>
    </header>
  )
}
