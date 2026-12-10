import { sql, type Kysely } from 'kysely'

// Trips whose dates are known only to the year ("Just the year"). Like month
// precision, the stored dates are the first day: here, 1 January.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('trips').dropConstraint('trips_date_precision_check').execute()
  await db.schema
    .alterTable('trips')
    .addCheckConstraint('trips_date_precision_check', sql`date_precision in ('day', 'month', 'year')`)
    .execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  // A year's trips become January trips: the closest the old values allow.
  await sql`update trips set date_precision = 'month' where date_precision = 'year'`.execute(db)
  await db.schema.alterTable('trips').dropConstraint('trips_date_precision_check').execute()
  await db.schema
    .alterTable('trips')
    .addCheckConstraint('trips_date_precision_check', sql`date_precision in ('day', 'month')`)
    .execute()
}
