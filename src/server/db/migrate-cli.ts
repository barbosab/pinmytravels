/**
 * Applies pending migrations and exits. In the container image:
 *   node .output/jobs/migrate.mjs
 * Needs DATABASE_URL only.
 */
import { createDb } from './client'
import { migrateToLatest } from './migrate'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is required.')
  process.exit(1)
}

const db = createDb(url)
try {
  const { results = [] } = await migrateToLatest(db)
  if (results.length === 0) console.log('Database is up to date.')
  for (const r of results) console.log(`${r.status}: ${r.migrationName}`)
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  process.exitCode = 1
} finally {
  await db.destroy()
}
