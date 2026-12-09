import appCss from '../styles/app.css?url'
import type { ReactNode } from 'react'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouteContext,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { Centered, NotFound } from '../components/Centered'
import { Header } from '../components/Header'
import type { Viewer } from '../lib/types'
import { getViewerFn } from '../server/functions/viewer'

export const Route = createRootRouteWithContext<Viewer>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Pin My Travels' },
      {
        name: 'description',
        content: "Pin the places you've been and want to go, and collect a stamp for every country.",
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
  }),
  beforeLoad: async (): Promise<Viewer> => getViewerFn(),
  // The HTML document. Every page, error and "not found" renders inside it, so
  // none of them may render <html> themselves.
  shellComponent: Document,
  component: Layout,
  errorComponent: ErrorPage,
  notFoundComponent: NotFound,
})

function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function Layout() {
  const viewer = useRouteContext({ from: '__root__' })
  return (
    <>
      <a href="#main-content" className="skip-link no-print">Skip to content</a>
      <Header viewer={viewer} />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-5 py-7 sm:py-10">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl px-5 pb-10 text-xs text-ink-soft">
        Country outlines from{' '}
        <a className="underline" href="https://www.naturalearthdata.com/">
          Natural Earth
        </a>
        . Places from{' '}
        <a className="underline" href="https://www.geonames.org/">
          GeoNames
        </a>
        ,{' '}
        <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
          CC BY 4.0
        </a>
        .{' '}
        <a className="underline" href="/privacy">
          Privacy
        </a>
      </footer>
    </>
  )
}

function ErrorPage({ error }: ErrorComponentProps) {
  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <Centered title="Something went wrong">
        <p className="text-ink-soft">{error instanceof Error ? error.message : 'Please try again.'}</p>
        <a href="/" className="mt-4 inline-block text-sea underline">
          Go home
        </a>
      </Centered>
    </main>
  )
}
