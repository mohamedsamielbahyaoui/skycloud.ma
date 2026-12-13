/**
 * Écrit les 3 modèles à coller dans Resend → Templates (HTML avec variables {{{NOM}}}).
 *   npx tsx scripts/modeles-resend.ts   → .data/modeles-resend/*.html + variables.json
 */
import fs from "node:fs";
import path from "node:path";
import { storeConfig } from "../config/store.config";
import { mergeSettings } from "../src/lib/store-pure";
import type { Store } from "../src/lib/store";
import { resendTemplates } from "../src/lib/email/templates";

const store: Store = { ...mergeSettings({}), currency: storeConfig.currency, domain: storeConfig.domain };
const out = path.join(process.cwd(), ".data", "modeles-resend");
fs.mkdirSync(out, { recursive: true });
const meta: Record<string, unknown> = {};
for (const t of resendTemplates(store)) {
  fs.writeFileSync(path.join(out, `${t.key}.html`), t.html);
  meta[t.key] = { name: t.name, subject: t.subject, variables: t.variables, size: t.html.length };
  console.log(`${t.key} | ${t.variables.length} variables | ${t.html.length} car. | ${t.name}`);
}
fs.writeFileSync(path.join(out, "variables.json"), JSON.stringify(meta, null, 2));
