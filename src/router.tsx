import { createRouter } from '@tanstack/react-router'
import { NotFound } from './components/Centered'
import type { Viewer } from './lib/types'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  return createRouter({
    routeTree,
    // Replaced per request by the root route's beforeLoad.
    context: { authenticated: false, user: null } satisfies Viewer,
    defaultPreload: 'intent',
    scrollRestoration: true,
    // For notFound() thrown by any route (a trip that doesn't exist, say).
    defaultNotFoundComponent: NotFound,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
