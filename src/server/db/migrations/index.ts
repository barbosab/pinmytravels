/**
 * Every migration, in order. Listed here (not read from disk) so they are
 * bundled into the server and the migrate job. A new migration gets the next
 * number and a line below; never edit or reorder one that has been released.
 */
import type { Migration } from 'kysely/migration'
import * as m0001 from './0001_users_and_invites'
import * as m0002 from './0002_trips_and_wishes'
import * as m0003 from './0003_passport_sharing'
import * as m0004 from './0004_home_country'
import * as m0005 from './0005_approximate_dates'
import * as m0006 from './0006_year_precision'
import * as m0007 from './0007_friends'

export const migrations: Record<string, Migration> = {
  '0001_users_and_invites': m0001,
  '0002_trips_and_wishes': m0002,
  '0003_passport_sharing': m0003,
  '0004_home_country': m0004,
  '0005_approximate_dates': m0005,
  '0006_year_precision': m0006,
  '0007_friends': m0007,
}
