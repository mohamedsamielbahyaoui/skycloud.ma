/**
 * Recharge les commandes fictives enregistrées dans le dépôt (data/demo/commandes-fictives.json).
 *   npm run demo:import               ajoute les commandes
 *   npm run demo:import -- --replace  remplace les commandes fictives générées déjà présentes
 * Lit DATABASE_URL (.env.local) ; sans DATABASE_URL : base locale ./.data (application arrêtée).
 * Ne modifie ni le stock ni les produits ; les commandes restent marquées « Fictive ».
 */
import fs from "node:fs";
import path from "node:path";
import { loadEnv } from "./env";

loadEnv();

async function main() {
  const file = process.argv.find((a) => a.endsWith(".json")) ?? path.join(process.cwd(), "data", "demo", "commandes-fictives.json");
  const { orders } = JSON.parse(fs.readFileSync(file, "utf8"));
  const { openPglite, applySchema } = await import("../src/lib/db");
  const { importDemoSeed } = await import("../src/lib/demo-orders");
  let db;
  if (process.env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
    db = {
      kind: "postgres" as const,
      query: (text: string, params: unknown[] = []) => sql.unsafe(text, params as never[]) as never,
      exec: async (text: string) => void (await sql.unsafe(text)),
      tx: <T>(fn: (q: never) => Promise<T>) => sql.begin((t) => fn(((text: string, params: unknown[] = []) => t.unsafe(text, params as never[])) as never)) as Promise<T>,
      close: () => sql.end(),
    };
  } else {
    db = await openPglite(path.join(process.cwd(), ".data", "pg"));
    await applySchema(db);
  }
  const n = await importDemoSeed(db as never, orders, { replace: process.argv.includes("--replace") });
  await db.close();
  console.log(`✓ ${n} commandes fictives chargées depuis ${path.relative(process.cwd(), file)}`);
}

main().catch((e) => {
  console.error("✗", e);
  process.exit(1);
});
