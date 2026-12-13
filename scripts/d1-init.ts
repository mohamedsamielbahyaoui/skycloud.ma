/**
 * Génère le fichier SQL qui prépare une base Cloudflare D1 neuve : tables, catalogue de départ, compte administrateur.
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run d1:init
 *   → écrit .data/d1-init.sql, puis :
 *   npx wrangler d1 execute sky-cloud-db --remote --file=.data/d1-init.sql
 * Les tables utilisent « CREATE TABLE IF NOT EXISTS » et le catalogue « ON CONFLICT DO NOTHING » : rejouable sans risque.
 */
import fs from "node:fs";
import path from "node:path";
import { catalogStatements, ensureAdmin } from "../src/lib/db-setup";
import { splitStatements } from "../src/lib/db";

/** Valeur SQL littérale (chaînes échappées, booléens en 0/1, JSON en texte). */
function literal(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  if (v instanceof Date) return `'${v.toISOString()}'`;
  const text = typeof v === "object" ? JSON.stringify(v) : String(v);
  return `'${text.replace(/'/g, "''")}'`;
}

/** Remplace $1, $2… par les valeurs littérales. */
function inline(text: string, params: unknown[] = []): string {
  return text.replace(/\$(\d+)/g, (_, n) => literal(params[Number(n) - 1]));
}

async function main() {
  const schema = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  const out: string[] = [];
  out.push("-- Initialisation Sky Cloud (généré par scripts/d1-init.ts)");
  out.push(...splitStatements(schema).map((s) => s + ";"));
  // --remplacer-catalogue : vide produits, rayons et marques avant de recharger catalog/data (refusé s'il y a des commandes)
  if (process.argv.includes("--remplacer-catalogue")) {
    // Chaque suppression ne s'applique que si la boutique n'a encore aucune commande
    const sansCommande = "WHERE (SELECT count(*) FROM orders) = 0";
    for (const t of ["stock_movements", "products", "categories", "brands"]) out.push(`DELETE FROM ${t} ${sansCommande};`);
  }
  for (const st of catalogStatements()) out.push(inline(st.text, st.params) + ";");

  // Compte administrateur : le mot de passe n'est jamais écrit en clair, seulement son empreinte
  const captured: string[] = [];
  const q = async (text: string, params: unknown[] = []) => {
    captured.push(inline(text, params) + ";");
    return [];
  };
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) console.warn("! ADMIN_EMAIL / ADMIN_PASSWORD absents : aucun compte administrateur ne sera créé.");
  await ensureAdmin(q, email, password);
  out.push(...captured);

  const target = path.join(process.cwd(), ".data", "d1-init.sql");
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, out.join("\n") + "\n");
  console.log(`✓ ${out.length} instructions écrites dans ${path.relative(process.cwd(), target)}`);
  console.log("  Envoyer vers D1 : npx wrangler d1 execute sky-cloud-db --remote --file=.data/d1-init.sql");
}

main().catch((e) => {
  console.error("✗", e instanceof Error ? e.message : e);
  process.exit(1);
});
