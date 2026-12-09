/**
 * An in-process Postgres (PGlite) with every migration applied, for tests.
 * Each call gets a fresh, empty database.
 */
import { PGlite } from '@electric-sql/pglite'
import { Kysely } from 'kysely'
import { PGliteDialect } from 'kysely-pglite-dialect'
import { migrateToLatest } from './migrate'
import type { Database } from './schema'

export async function createTestDb(): Promise<Kysely<Database>> {
  const db = new Kysely<Database>({ dialect: new PGliteDialect(new PGlite()) })
  await migrateToLatest(db)
  return db
}
