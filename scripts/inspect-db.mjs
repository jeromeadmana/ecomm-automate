import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);

const tables = await sql`
  select table_schema, table_name
  from information_schema.tables
  where table_schema not in ('pg_catalog', 'information_schema')
  order by table_schema, table_name
`;
console.log("TABLES:");
for (const t of tables) console.log(`  ${t.table_schema}.${t.table_name}`);

const types = await sql`
  select n.nspname as schema, t.typname as name
  from pg_type t
  join pg_namespace n on n.oid = t.typnamespace
  where t.typtype = 'e'
  order by 1, 2
`;
console.log("ENUM TYPES:");
for (const t of types) console.log(`  ${t.schema}.${t.name}`);

try {
  const journal = await sql`select id, hash, created_at from drizzle.__drizzle_migrations order by id`;
  console.log("DRIZZLE JOURNAL rows:", journal.length);
  for (const j of journal) console.log(`  id=${j.id} created_at=${j.created_at}`);
} catch (e) {
  console.log("DRIZZLE JOURNAL: not present (" + e.message + ")");
}
