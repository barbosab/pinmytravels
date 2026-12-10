import type { Kysely } from 'kysely'

// A trip whose dates are a guess, to show as such and to find again once the
// real dates turn up. Existing trips keep the dates they have: exact.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('trips')
    .addColumn('dates_approximate', 'boolean', (col) => col.notNull().defaultTo(false))
    .execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('trips').dropColumn('dates_approximate').execute()
}
