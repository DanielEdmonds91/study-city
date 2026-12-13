import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const citySave = sqliteTable('city_save', {
 id:text('id').primaryKey(),
 payload:text('payload').notNull(),
 updatedAt:integer('updated_at').notNull(),
});
