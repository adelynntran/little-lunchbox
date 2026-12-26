import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const appState = sqliteTable("app_state", {
  owner: text("owner").primaryKey().notNull(),
  dishesJson: text("dishes_json").notNull(),
  planJson: text("plan_json").notNull(),
  pantryItemsJson: text("pantry_items_json").notNull().default("[]"),
  checkedItemsJson: text("checked_items_json").notNull().default("[]"),
  seed: integer("seed").notNull().default(0),
  revision: integer("revision").notNull().default(1),
  updatedAt: integer("updated_at").notNull(),
});

export const appStateBackup = sqliteTable("app_state_backup", {
  owner: text("owner").notNull(),
  day: text("day").notNull(),
  dishesJson: text("dishes_json").notNull(),
  planJson: text("plan_json").notNull(),
  pantryItemsJson: text("pantry_items_json").notNull(),
  checkedItemsJson: text("checked_items_json").notNull(),
  seed: integer("seed").notNull(),
  revision: integer("revision").notNull(),
}, (table) => [primaryKey({ columns: [table.owner, table.day] })]);

export const sharedDish = sqliteTable("shared_dish", {
  code: text("code").primaryKey().notNull(),
  dishJson: text("dish_json").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

export const shareTries = sqliteTable("share_tries", {
  owner: text("owner").primaryKey().notNull(),
  hour: integer("hour").notNull(),
  tries: integer("tries").notNull(),
});
