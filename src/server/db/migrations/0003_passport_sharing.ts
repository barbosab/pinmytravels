import type { Kysely } from 'kysely'

// The secret part of a shared passport's link. Null: not shared.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('users')
    .addColumn('share_token', 'text', (c) => c.unique())
    .execute()
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('users').dropColumn('share_token').execute()
}
