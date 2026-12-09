/**
 * The shared database connection. With MIGRATE_ON_START, the first use waits
 * for pending migrations; otherwise run the migrate job before starting a new
 * version (docs/self-hosting.md).
 */
import { Kysely, PostgresDialect } from 'kysely'
import pg from 'pg'
import { getConfig } from '../config/env'
import { migrateToLatest } from './migrate'
import type { Database } from './schema'

// Return DATE columns as 'YYYY-MM-DD' strings. pg's default turns them into
// Dates at local midnight, which shifts the day depending on the server's
// time zone.
const DATE_OID = 1082
pg.types.setTypeParser(DATE_OID, (value) => value)

export function createDb(databaseUrl: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({ connectionString: databaseUrl, max: 10 }),
    }),
  })
}

let db: Kysely<Database> | undefined
let ready: Promise<Kysely<Database>> | undefined
let override: Kysely<Database> | undefined

export function getDb(): Promise<Kysely<Database>> {
  if (override) return Promise.resolve(override)
  if (!ready) {
    const config = getConfig()
    db = createDb(config.databaseUrl)
    const instance = db
    ready = config.migrateOnStart
      ? migrateToLatest(instance).then(
          () => instance,
          (err) => {
            ready = undefined
            throw err
          },
        )
      : Promise.resolve(instance)
  }
  return ready
}

/** Test hook: use this database instead of DATABASE_URL. */
export function setDbForTests(instance: Kysely<Database> | undefined): void {
  override = instance
}
