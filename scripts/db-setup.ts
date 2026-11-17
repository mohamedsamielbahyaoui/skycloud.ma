/**
 * Prépare la base de la boutique : tables, catalogue de départ, compte administrateur.
 *   npm run db:setup
 * Lit .env.local (DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD). Sans DATABASE_URL : base locale ./.data
 * Option --if-configured : ne fait rien si DATABASE_URL est absent (utilisé au build sur l'hébergeur).
 */
import path from "node:path";
import { loadEnv } from "./env";

loadEnv();

async function main() {
  if (process.argv.includes("--if-configured") && !process.env.DATABASE_URL) {
    console.log("! DATABASE_URL absent : base non préparée (la boutique utilisera une base temporaire).");
    return;
  }
  const { applySchema, openPglite } = await import("../src/lib/db");
  const { setupDatabase } = await import("../src/lib/db-setup");
  void applySchema;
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
    console.log("→ Base PostgreSQL (DATABASE_URL)");
  } else {
    db = await openPglite(path.join(process.cwd(), ".data", "pg"));
    console.log("→ Base locale embarquée (./.data/pg)");
  }
  await setupDatabase(db as never);
  await db.close();
  console.log("✓ Base prête");
}

main().catch((e) => {
  console.error("✗", e);
  process.exit(1);
});
