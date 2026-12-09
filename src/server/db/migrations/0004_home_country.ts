import type { Kysely } from 'kysely'

// The country someone lives in, chosen on the account page. Null: not set.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('users').addColumn('home_country', 'text').execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('users').dropColumn('home_country').execute()
}
