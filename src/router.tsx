import { createRouter } from '@tanstack/react-router'
import type { Viewer } from './lib/types'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  return createRouter({
    routeTree,
    // Replaced per request by the root route's beforeLoad.
    context: { authenticated: false, user: null } satisfies Viewer,
    defaultPreload: 'intent',
    scrollRestoration: true,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
