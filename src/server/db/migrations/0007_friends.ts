import { sql, type Kysely } from 'kysely'

/**
 * Travel friends. A friendship starts from a one-time invite link that one
 * person hands to another outside the app; there is no way to find or reach
 * anyone from inside it.
 *
 * friend_invites holds only a hash of each link's secret. friendships has two
 * rows per friendship, one per direction: what user_id shows friend_id.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('friend_invites')
    .addColumn('token_hash', 'text', (c) => c.primaryKey())
    .addColumn('created_by', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(sql`now()`))
    .addColumn('expires_at', 'timestamptz', (c) => c.notNull())
    .execute()
  await db.schema.createIndex('friend_invites_created_by_idx').on('friend_invites').column('created_by').execute()

  await db.schema
    .createTable('friendships')
    .addColumn('user_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('friend_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('shares_cities', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('shares_wishes', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('friendships_pkey', ['user_id', 'friend_id'])
    .addCheckConstraint('friendships_not_self_check', sql`user_id <> friend_id`)
    .execute()
  await db.schema.createIndex('friendships_friend_id_idx').on('friendships').column('friend_id').execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('friendships').execute()
  await db.schema.dropTable('friend_invites').execute()
}
