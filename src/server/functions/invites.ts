import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireUser } from '../auth'
import { LIMITS, hit } from '../rate-limit'
import { getDb } from '../db/client'
import { ForbiddenError } from '../errors'
import { formatInviteCode, normalizeInviteCode } from '../invites/codes'
import { createInvite, listInvites, revokeInvite } from '../invites/repository'

async function requireAdmin() {
  const user = await requireUser()
  if (!user.isAdmin) throw new ForbiddenError()
  return user
}

async function requireAdminForWrite() {
  const user = await requireAdmin()
  hit(LIMITS.write, user.id)
  return user
}

export interface InviteView {
  code: string
  display: string
  createdAt: string
  status: 'unused' | 'used' | 'revoked'
  usedBy: string | null
}

export const listInvitesFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<InviteView[]> => {
    await requireAdmin()
    const rows = await listInvites(await getDb())
    return rows.map((r) => ({
      code: r.code,
      display: formatInviteCode(r.code),
      createdAt: r.created_at.toISOString(),
      status: r.used_by || r.used_at ? 'used' : r.revoked_at ? 'revoked' : 'unused',
      usedBy: r.used_by_handle,
    }))
  },
)

export const createInviteFn = createServerFn({ method: 'POST' }).handler(async () => {
  const admin = await requireAdminForWrite()
  const code = await createInvite(await getDb(), admin.id)
  return { code, display: formatInviteCode(code) }
})

export const revokeInviteFn = createServerFn({ method: 'POST' })
  .validator(z.object({ code: z.string().max(100) }))
  .handler(async ({ data }) => {
    await requireAdminForWrite()
    return { revoked: await revokeInvite(await getDb(), normalizeInviteCode(data.code)) }
  })
