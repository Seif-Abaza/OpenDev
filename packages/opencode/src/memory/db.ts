import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core"
import { Timestamps } from "../storage/schema.sql"

export const MemoryTable = sqliteTable(
  "memory",
  {
    id: text().primaryKey(),
    input_hash: text().notNull(),
    route: text().notNull(),
    complexity: real().notNull(),
    capabilities: text({ mode: "json" }).$type<string[]>().notNull(),
    success: integer().notNull().default(1),
    latency: integer(),
    token_cost: integer(),
    model: text(),
    ...Timestamps,
  },
  (table) => [
    index("memory_input_hash_idx").on(table.input_hash),
    index("memory_route_idx").on(table.route),
    index("memory_time_created_idx").on(table.time_created),
  ],
)
