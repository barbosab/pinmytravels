/**
 * Every migration, in order. Listed here (not read from disk) so they are
 * bundled into the server and the migrate job. A new migration gets the next
 * number and a line below; never edit or reorder one that has been released.
 */
import type { Migration } from 'kysely/migration'
import * as m0001 from './0001_users_and_invites'

export const migrations: Record<string, Migration> = {
  '0001_users_and_invites': m0001,
}
