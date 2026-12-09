import { redirect } from '@tanstack/react-router'
import type { Viewer } from './types'

/** For pages that need an account: sign in first, then finish signing up. */
export function requireAccount(context: Viewer, href: string) {
  if (!context.authenticated) {
    throw redirect({ to: '/auth/login', search: { returnTo: href }, reloadDocument: true })
  }
  if (!context.user) throw redirect({ to: '/signup' })
  return context.user
}
