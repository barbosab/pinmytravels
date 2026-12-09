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
  component: () => (
    <Shell>
      <Outlet />
    </Shell>
  ),
  errorComponent: ErrorPage,
  notFoundComponent: () => (
    <Shell>
      <Centered title="Off the map">
        <p>That page doesn't exist.</p>
        <a href="/" className="mt-4 inline-block text-sea underline">Go home</a>
      </Centered>
    </Shell>
  ),
})

function Shell({ children }: { children: ReactNode }) {
  const viewer = useRouteContext({ from: '__root__' })
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Header viewer={viewer} />
        <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
        <Scripts />
      </body>
    </html>
  )
}

function ErrorPage({ error }: ErrorComponentProps) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <main className="mx-auto max-w-5xl px-5 py-10">
          <Centered title="Something went wrong">
            <p className="text-ink-soft">{error instanceof Error ? error.message : 'Please try again.'}</p>
            <a href="/" className="mt-4 inline-block text-sea underline">Go home</a>
          </Centered>
        </main>
        <Scripts />
      </body>
    </html>
  )
}

export function Centered({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border-2 border-dashed border-ink/20 bg-white/60 p-8 text-center">
      <h1 className="stamp-title mb-3 text-xl text-stamp">{title}</h1>
      {children}
    </div>
  )
}
