import { createFileRoute, redirect } from '@tanstack/react-router'
import { logoutFn } from '../../server/functions/auth'

export const Route = createFileRoute('/auth/logout')({
  beforeLoad: async () => {
    const { url } = await logoutFn()
    throw redirect({ href: url })
  },
  component: () => null,
})
