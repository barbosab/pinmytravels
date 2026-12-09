import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { validateHandle } from '../../lib/handle'
import { isAdminSubject, requireIdentity, setSessionUser } from '../auth'
import { getConfig } from '../config/env'
import { getDb } from '../db/client'
import { needsInvite, signUp } from '../signup/signup'
import { isHandleTaken } from '../users/repository'
import { LIMITS, hit } from '../rate-limit'

export const getSignupInfoFn = createServerFn({ method: 'GET' }).handler(async () => {
  const { subject } = await requireIdentity()
  return {
    needsInvite: needsInvite(getConfig().signupMode, isAdminSubject(subject)),
    // Shown to the person themselves, so an operator can find their own
    // subject for ADMIN_SUBJECTS (docs/configuration.md).
    subject,
  }
})

export const checkHandleFn = createServerFn({ method: 'GET' })
  .validator(z.object({ handle: z.string().max(100) }))
  .handler(async ({ data }) => {
    const { subject } = await requireIdentity()
    hit(LIMITS.search, subject)
    const check = validateHandle(data.handle)
    if (!check.valid) return { available: false, reason: check.reason }
    if (await isHandleTaken(await getDb(), check.handle)) {
      return { available: false, reason: 'That handle is taken.' }
    }
    return { available: true }
  })

export const signUpFn = createServerFn({ method: 'POST' })
  .validator(z.object({ handle: z.string().max(100), inviteCode: z.string().max(100).optional() }))
  .handler(async ({ data }) => {
    const { issuer, subject } = await requireIdentity()
    hit(LIMITS.signup, subject)
    const user = await signUp(await getDb(), {
      issuer,
      subject,
      handle: data.handle,
      inviteCode: data.inviteCode,
      mode: getConfig().signupMode,
      isAdmin: isAdminSubject(subject),
    })
    return { next: await setSessionUser(user.id) }
  })
