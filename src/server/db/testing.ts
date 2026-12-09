/**
 * An in-process Postgres (PGlite) with every migration applied, for tests.
 * Each call gets a fresh, empty database. DATE columns come back as strings,
 * as in client.ts.
 */
import { PGlite } from '@electric-sql/pglite'
import { Kysely } from 'kysely'
import { PGliteDialect } from 'kysely-pglite-dialect'
import { migrateToLatest } from './migrate'
import type { Database } from './schema'

export async function createTestDb(): Promise<Kysely<Database>> {
  const db = new Kysely<Database>({ dialect: new PGliteDialect(new PGlite({ parsers: { 1082: (value: string) => value } })) })
  await migrateToLatest(db)
  return db
}
