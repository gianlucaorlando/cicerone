import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
export const profiles=sqliteTable('profiles',{userId:text('user_id').primaryKey(),name:text('name').notNull(),interest:text('interest').notNull().default('culture')});
export const journeys=sqliteTable('journeys',{id:text('id').notNull(),userId:text('user_id').notNull(),payload:text('payload').notNull(),updatedAt:integer('updated_at').notNull()},table=>[index('idx_journeys_user_updated').on(table.userId,table.updatedAt)]);
export const usage=sqliteTable('ai_usage',{key:text('key').primaryKey(),count:integer('count').notNull().default(0)});
