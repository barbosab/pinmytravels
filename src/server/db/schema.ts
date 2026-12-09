/**
 * Table types for Kysely. They describe the database after every migration in
 * ./migrations has run; change both together.
 */
import type { ColumnType, Generated, Insertable, Selectable } from 'kysely'

type CreatedAt = ColumnType<Date, Date | undefined, never>

export interface UsersTable {
  id: Generated<string>
  /** The identity provider's issuer and subject: together, who signed in. */
  oidc_issuer: string
  oidc_subject: string
  /** Public name chosen at sign-up. Stored lower case; unique. */
  handle: string
  created_at: CreatedAt
}

export interface InviteCodesTable {
  code: string
  created_by: string | null
  created_at: CreatedAt
  used_by: string | null
  used_at: Date | null
  revoked_at: Date | null
}

export interface Database {
  users: UsersTable
  invite_codes: InviteCodesTable
}

export type User = Selectable<UsersTable>
export type NewUser = Insertable<UsersTable>
export type InviteCode = Selectable<InviteCodesTable>
