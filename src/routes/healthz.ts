import { createFileRoute } from '@tanstack/react-router'

/** Container health check. Touches neither the database nor the session. */
export const Route = createFileRoute('/healthz')({
  server: {
    handlers: {
      GET: () =>
        new Response('ok\n', {
          headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' },
        }),
    },
  },
})
