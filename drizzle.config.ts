import type { Config } from "drizzle-kit";

export default {
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Populated at migrate/push time; not required for `generate`.
    url: process.env.DATABASE_URL ?? "",
  },
  // Shared DB: keep our migration bookkeeping isolated from any other Drizzle
  // app's default `drizzle.__drizzle_migrations` journal.
  migrations: {
    table: "ecomm_migrations",
    schema: "drizzle",
  },
  strict: true,
  verbose: true,
} satisfies Config;
