import { createFileRoute, redirect } from '@tanstack/react-router'
import { completeCallbackFn } from '../../server/functions/auth'

/** The identity provider sends the browser back here after sign-in. */
export const Route = createFileRoute('/auth/callback')({
  beforeLoad: async () => {
    const { url } = await completeCallbackFn()
    throw redirect({ href: url })
  },
  component: () => null,
})
