/**
 * Crée un administrateur ou change son mot de passe.
 *   npm run admin:create -- email@exemple.ma "mot-de-passe"
 * L'application doit être arrêtée si la base locale (./.data) est utilisée.
 */
import path from "node:path";
import { loadEnv } from "./env";

loadEnv();

async function main() {
  const [email, password] = process.argv.slice(2);
  if (!email || !password || password.length < 10) {
    console.error('Usage : npm run admin:create -- email@exemple.ma "mot-de-passe" (10 caractères minimum)');
    process.exit(1);
  }
  const { applySchema, openPglite } = await import("../src/lib/db");
  const { ensureAdmin } = await import("../src/lib/db-setup");
  if (process.env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
    await ensureAdmin(((t: string, p: unknown[] = []) => sql.unsafe(t, p as never[])) as never, email, password);
    await sql.end();
  } else {
    const db = await openPglite(path.join(process.cwd(), ".data", "pg"));
    await applySchema(db);
    await ensureAdmin(db.query, email, password);
    await db.close();
  }
  console.log(`✓ Administrateur enregistré : ${email.toLowerCase()}`);
}

main().catch((e) => {
  console.error("✗", e);
  process.exit(1);
});
