/**
 * The /auth/* routes call these on the server; each returns a URL to redirect to.
 */
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { beginLogin, completeCallback, logout } from '../auth'

export const beginLoginFn = createServerFn({ method: 'GET' })
  .validator(z.object({ returnTo: z.string().optional() }))
  .handler(async ({ data }) => ({ url: await beginLogin(data.returnTo) }))

export const completeCallbackFn = createServerFn({ method: 'GET' }).handler(async () => ({
  url: await completeCallback(),
}))

export const logoutFn = createServerFn({ method: 'GET' }).handler(async () => ({
  url: await logout(),
}))
