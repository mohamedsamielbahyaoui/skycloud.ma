/**
 * Sauvegarde et restauration de la base de la boutique.
 *   npm run db:backup                         → écrit backups/sauvegarde-AAAA-MM-JJ-HHMM.json
 *   npm run db:restore -- <fichier> --confirm → remplace TOUT le contenu de la base par la sauvegarde
 * Lit .env.local (DATABASE_URL). Le fichier contient des données clients : ne jamais le publier.
 */
import fs from "node:fs";
import path from "node:path";
import { loadEnv } from "./env";

loadEnv();

// Ordre d'insertion (les tables référencées d'abord)
const TABLES = ["settings", "media", "categories", "brands", "products", "customers", "orders", "order_items", "admin_users"] as const;

async function main() {
  const { getDb } = await import("../src/lib/db");
  const db = await getDb();
  const restore = process.argv[2] === "restore";
  const file = process.argv[3];

  if (!restore) {
    const data: Record<string, unknown[]> = {};
    for (const t of TABLES) data[t] = await db.query(`SELECT * FROM ${t} ORDER BY 1`);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
    const out = path.join(process.cwd(), "backups", `sauvegarde-${stamp}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ version: 1, createdAt: new Date().toISOString(), data }));
    console.log(`✓ Sauvegarde écrite : ${path.relative(process.cwd(), out)}`);
    for (const t of TABLES) console.log(`  ${t} : ${data[t].length} ligne(s)`);
  } else {
    if (!file || !process.argv.includes("--confirm")) throw new Error("Usage : npm run db:restore -- <fichier.json> --confirm  (remplace tout le contenu de la base)");
    const { data } = JSON.parse(fs.readFileSync(file, "utf8")) as { data: Record<string, Record<string, unknown>[]> };
    const isJson = (v: unknown) => v !== null && typeof v === "object";
    // Une seule suite d'écritures : effacement puis rechargement, par paquets (D1 limite la taille d'un lot)
    const statements: { text: string; params?: unknown[] }[] = [];
    for (const t of [...TABLES].reverse()) statements.push({ text: `DELETE FROM ${t}` });
    for (const t of TABLES) {
      for (const row of data[t] ?? []) {
        const cols = Object.keys(row);
        const vals = cols.map((c) => (isJson(row[c]) ? JSON.stringify(row[c]) : row[c]));
        statements.push({ text: `INSERT INTO ${t} (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${cols.map((_, k) => `$${k + 1}`).join(",")})`, params: vals });
      }
    }
    for (let k = 0; k < statements.length; k += 150) await db.batch(statements.slice(k, k + 150));
    console.log(`✓ Base restaurée depuis ${file}`);
  }
  await db.close();
}

main().catch((e) => {
  console.error("✗", e.message);
  process.exit(1);
});
