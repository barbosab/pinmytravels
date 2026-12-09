import { createServerFn } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'
import { z } from 'zod'
import { sharedPassportToday, type PassportView } from '../../lib/passport'
import { requireUser } from '../auth'
import { LIMITS, clientAddress, hit } from '../rate-limit'
import { getDb } from '../db/client'
import { getOwnPassport, getSharedPassport, setSharing } from '../passport/repository'

/** Today on the server, in UTC. */
const serverToday = () => new Date().toISOString().slice(0, 10)


export const getOwnPassportFn = createServerFn({ method: 'GET' })
  .validator(z.object({ today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    return getOwnPassport(await getDb(), user, data.today ?? serverToday())
  })

export const setSharingFn = createServerFn({ method: 'POST' })
  .validator(z.object({ enabled: z.boolean() }))
  .handler(async ({ data }) => {
    const user = await requireUser()
    hit(LIMITS.write, user.id)
    return { shareToken: await setSharing(await getDb(), user.id, data.enabled) }
  })

/** Public: anyone with the link. Kept out of search engines. */
export const getSharedPassportFn = createServerFn({ method: 'GET' })
  .validator(z.object({ token: z.string().max(64) }))
  .handler(async ({ data }): Promise<PassportView | null> => {
    setResponseHeader('X-Robots-Tag', 'noindex, nofollow')
    hit(LIMITS.sharedPassport, clientAddress())
    return (await getSharedPassport(await getDb(), data.token, sharedPassportToday())) ?? null
  })
