/**
 * Idempotent seed: a sample product to exercise the pipeline locally.
 * Safe to re-run — onConflictDoNothing on the unique URL (no duplicate rows).
 * Run with: npm run db:seed   (requires DATABASE_URL in .env.local;
 * the npm script loads it via Node's native --env-file flag).
 */
import { db } from "./index";
import { products } from "./schema";
import { sql } from "drizzle-orm";

async function main() {
  const sampleUrl = "https://example-shop.myshopify.com/products/sample";

  await db
    .insert(products)
    .values({
      name: "Sample Shopify Product",
      sku: "SAMPLE-001",
      url: sampleUrl,
      sourceType: "api",
      sourceConfig: { adapter: "shopify", handle: "sample" },
      targetQuantity: 1,
      checkIntervalSeconds: 300,
    })
    .onConflictDoNothing({ target: products.url });

  const count = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(products);

  console.log(`Seed complete. products rows: ${count[0]?.n ?? 0}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
