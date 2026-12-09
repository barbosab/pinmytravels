import { createFileRoute, redirect } from '@tanstack/react-router'
import { beginLoginFn } from '../../server/functions/auth'

/** Starts sign-in. Link to it with a plain <a>, so it is a full page load. */
export const Route = createFileRoute('/auth/login')({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string } => ({
    returnTo: typeof search.returnTo === 'string' ? search.returnTo : undefined,
  }),
  beforeLoad: async ({ search }) => {
    const { url } = await beginLoginFn({ data: { returnTo: search.returnTo } })
    throw redirect({ href: url })
  },
  component: () => null,
})
