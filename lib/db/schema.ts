import {
  pgTableCreator,
  pgEnum,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  numeric,
  index,
} from "drizzle-orm/pg-core";

// This DB is shared with other apps. Namespace every table and enum type with
// an `ecomm_` prefix to avoid collisions on generic names (users, products, ...).
const TABLE_PREFIX = "ecomm_";
const pgTable = pgTableCreator((name) => `${TABLE_PREFIX}${name}`);

// ---------------------------------------------------------------------------
// Enums (prefixed — Postgres types are schema-global, so they collide too)
// ---------------------------------------------------------------------------
export const sourceType = pgEnum("ecomm_source_type", ["api", "scrape"]);
export const checkStatus = pgEnum("ecomm_check_status", ["ok", "error"]);
export const eventType = pgEnum("ecomm_event_type", ["restock", "oos", "qty_threshold"]);
export const taskStatus = pgEnum("ecomm_task_status", ["open", "done", "dismissed"]);
export const notifyChannel = pgEnum("ecomm_notify_channel", ["email"]);
export const notifyStatus = pgEnum("ecomm_notify_status", ["pending", "sent", "error"]);

// ---------------------------------------------------------------------------
// users — single admin for MVP
// ---------------------------------------------------------------------------
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// products — what we monitor
// source_config holds adapter-specific data:
//   api:    { adapter: "shopify", handle: "...", variantId?: "..." }
//   scrape: { stockSelector?, qtySelector?, priceSelector?, inStockRegex? }
// ---------------------------------------------------------------------------
export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    sku: text("sku"),
    url: text("url").unique(),
    sourceType: sourceType("source_type").notNull(),
    sourceConfig: jsonb("source_config").notNull().default({}),
    targetQuantity: integer("target_quantity"),
    checkIntervalSeconds: integer("check_interval_seconds").notNull().default(300),
    active: boolean("active").notNull().default(true),
    // Cached last-known state — drives transition detection without a full scan.
    lastInStock: boolean("last_in_stock"),
    lastQuantity: integer("last_quantity"),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    nextCheckAt: timestamp("next_check_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Poll selects active products whose next_check_at is due.
    index("ecomm_products_due_idx").on(t.active, t.nextCheckAt),
  ],
);

// ---------------------------------------------------------------------------
// stock_checks — append-only audit log of every poll (powers reporting)
// ---------------------------------------------------------------------------
export const stockChecks = pgTable(
  "stock_checks",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
    inStock: boolean("in_stock"),
    quantity: integer("quantity"),
    price: numeric("price", { precision: 12, scale: 2 }),
    status: checkStatus("status").notNull(),
    error: text("error"),
    raw: jsonb("raw"),
  },
  (t) => [index("ecomm_stock_checks_product_idx").on(t.productId, t.checkedAt)],
);

// ---------------------------------------------------------------------------
// stock_events — written ONLY on a state transition (dedupes alerts)
// ---------------------------------------------------------------------------
export const stockEvents = pgTable(
  "stock_events",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    type: eventType("type").notNull(),
    fromState: text("from_state"),
    toState: text("to_state"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ecomm_stock_events_product_idx").on(t.productId, t.at)],
);

// ---------------------------------------------------------------------------
// tasks — actionable items raised from events (alert-only v1)
// ---------------------------------------------------------------------------
export const tasks = pgTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    eventId: integer("event_id").references(() => stockEvents.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    status: taskStatus("status").notNull().default("open"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("ecomm_tasks_status_idx").on(t.status, t.createdAt)],
);

// ---------------------------------------------------------------------------
// notifications — delivery record per event (failure-isolated from poll loop)
// ---------------------------------------------------------------------------
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id")
    .notNull()
    .references(() => stockEvents.id, { onDelete: "cascade" }),
  channel: notifyChannel("channel").notNull(),
  status: notifyStatus("status").notNull().default("pending"),
  error: text("error"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
