/**
 * Crée un administrateur ou change son mot de passe.
 *   npm run admin:create -- email@exemple.ma "mot-de-passe"
 * L'application doit être arrêtée si la base locale (./.data/store.sqlite) est utilisée.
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
  const { applySchema, openLocalDb } = await import("../src/lib/db");
  const { ensureAdmin } = await import("../src/lib/db-setup");
  {
    const db = await openLocalDb(path.join(process.cwd(), ".data", "store.sqlite"));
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
