import { sql, type Kysely } from 'kysely'

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('trips')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('user_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('title', 'text')
    .addColumn('start_on', 'date', (c) => c.notNull())
    .addColumn('end_on', 'date')
    .addColumn('date_precision', 'text', (c) => c.notNull().defaultTo('day'))
    .addColumn('notes', 'text')
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn('updated_at', 'timestamptz', (c) => c.notNull().defaultTo(sql`now()`))
    .addCheckConstraint('trips_date_precision_check', sql`date_precision in ('day', 'month')`)
    .addCheckConstraint('trips_dates_order_check', sql`end_on is null or end_on >= start_on`)
    .execute()
  await db.schema.createIndex('trips_user_id_idx').on('trips').column('user_id').execute()

  await db.schema
    .createTable('trip_countries')
    .addColumn('trip_id', 'uuid', (c) => c.notNull().references('trips.id').onDelete('cascade'))
    .addColumn('country_code', 'text', (c) => c.notNull())
    .addPrimaryKeyConstraint('trip_countries_pkey', ['trip_id', 'country_code'])
    .execute()

  // A copy of each place as chosen, so a later update to the place list never
  // changes or breaks someone's trip.
  await db.schema
    .createTable('trip_places')
    .addColumn('trip_id', 'uuid', (c) => c.notNull().references('trips.id').onDelete('cascade'))
    .addColumn('place_id', 'integer', (c) => c.notNull())
    .addColumn('name', 'text', (c) => c.notNull())
    .addColumn('country_code', 'text', (c) => c.notNull())
    .addColumn('latitude', 'double precision', (c) => c.notNull())
    .addColumn('longitude', 'double precision', (c) => c.notNull())
    .addPrimaryKeyConstraint('trip_places_pkey', ['trip_id', 'place_id'])
    .execute()

  await db.schema
    .createTable('wishes')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('user_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('country_code', 'text', (c) => c.notNull())
    .addColumn('place_id', 'integer')
    .addColumn('place_name', 'text')
    .addColumn('latitude', 'double precision')
    .addColumn('longitude', 'double precision')
    .addColumn('note', 'text')
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(sql`now()`))
    .addCheckConstraint(
      'wishes_place_check',
      sql`(place_id is null and place_name is null and latitude is null and longitude is null)
          or (place_id is not null and place_name is not null and latitude is not null and longitude is not null)`,
    )
    .execute()
  // One wish per country and one per place, per person.
  await sql`create unique index wishes_user_country_key on wishes (user_id, country_code) where place_id is null`.execute(db)
  await sql`create unique index wishes_user_place_key on wishes (user_id, place_id) where place_id is not null`.execute(db)
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('wishes').execute()
  await db.schema.dropTable('trip_places').execute()
  await db.schema.dropTable('trip_countries').execute()
  await db.schema.dropTable('trips').execute()
}
