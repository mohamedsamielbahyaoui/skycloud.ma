/**
 * Prépare la base de la boutique : tables, catalogue de départ, compte administrateur.
 *   npm run db:setup
 * Lit .env.local (ADMIN_EMAIL, ADMIN_PASSWORD). Base SQLite locale : ./.data/store.sqlite (production : Cloudflare D1, voir scripts/d1-init.ts)
 */
import path from "node:path";
import { loadEnv } from "./env";

loadEnv();

async function main() {
  const { applySchema, openLocalDb } = await import("../src/lib/db");
  const { setupDatabase } = await import("../src/lib/db-setup");
  let db;
  {
    db = await openLocalDb(path.join(process.cwd(), ".data", "store.sqlite"));
    console.log("→ Base SQLite locale (./.data/store.sqlite)");
  }
  await setupDatabase(db as never);
  await db.close();
  console.log("✓ Base prête");
}

main().catch((e) => {
  console.error("✗", e);
  process.exit(1);
});
