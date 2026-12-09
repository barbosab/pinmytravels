import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { logout, requireUser } from '../auth'
import { deleteAccount, exportAccount, setHomeCountry } from '../account/account'
import { getDb } from '../db/client'
import { LIMITS, hit } from '../rate-limit'

export const exportAccountFn = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await requireUser()
  hit(LIMITS.export, user.id)
  return exportAccount(await getDb(), user.id)
})

/** Deletes the account, signs out, and returns where to send the browser. */
export const deleteAccountFn = createServerFn({ method: 'POST' })
  .validator(z.object({ confirmHandle: z.string().max(100) }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await deleteAccount(await getDb(), user.id, data.confirmHandle)
    return { next: await logout() }
  })

export const setHomeCountryFn = createServerFn({ method: 'POST' })
  .validator(z.object({ countryCode: z.string().max(3).nullable() }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    await setHomeCountry(await getDb(), user.id, data.countryCode)
    return { ok: true }
  })
