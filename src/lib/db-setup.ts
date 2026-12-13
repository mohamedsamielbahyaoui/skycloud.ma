/**
 * Prépare une base : crée les tables, charge le catalogue de départ (catalog/data/*.json)
 * si la base est vide, et crée le compte administrateur défini dans l'environnement.
 */
import productsSeed from "@catalog/data/products.json";
import categoriesSeed from "@catalog/data/categories.json";
import brandsSeed from "@catalog/data/brands.json";
import { applySchema, toCents, type Db, type Query, type Statement } from "./db";
import { hashPassword } from "./password";

type SeedProduct = {
  slug: string;
  sku?: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  promoPrice: number | null;
  stock: number;
  shortDescription?: string;
  description?: string;
  images: string[];
  attributes?: Record<string, string>;
  featured?: boolean;
  createdAt?: string;
  condition?: string | null;
};

/**
 * Variantes : « Produit — Noir » et « Produit — Blanc » partagent le même groupe.
 * Renvoie { groupe, libellé } uniquement si au moins deux produits ont la même base.
 */
export function deriveVariants(names: { slug: string; name: string }[]) {
  const base = (n: string) => n.split(" — ")[0].trim();
  const count = new Map<string, number>();
  for (const p of names) if (p.name.includes(" — ")) count.set(base(p.name), (count.get(base(p.name)) ?? 0) + 1);
  const out = new Map<string, { group: string; label: string }>();
  for (const p of names) {
    const b = base(p.name);
    if ((count.get(b) ?? 0) >= 2) out.set(p.slug, { group: b, label: p.name.slice(b.length + 3).trim() });
  }
  return out;
}

const CONDITION_LABEL: Record<string, string> = { neuf: "Neuf", occasion: "Occasion", reconditionne: "Reconditionné" };

/** Statements du catalogue de départ (à exécuter dans une seule transaction). */
export function catalogStatements(): Statement[] {
  const products = productsSeed as unknown as SeedProduct[];
  const out: Statement[] = [];
  for (const [i, c] of (categoriesSeed as { slug: string; name: string; image: string | null; specKeys: string[] }[]).entries()) {
    out.push({
      text: `INSERT INTO categories (slug, name, image, position, spec_keys) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (slug) DO NOTHING`,
      params: [c.slug, c.name, c.image, i, c.specKeys ?? []],
    });
  }
  for (const b of brandsSeed as { slug: string; name: string }[]) {
    out.push({ text: `INSERT INTO brands (slug, name) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING`, params: [b.slug, b.name] });
  }
  const variants = deriveVariants(products);
  for (const p of products) {
    const v = variants.get(p.slug);
    out.push({
      text: `INSERT INTO products (slug, sku, name, brand, category, price_cents, promo_cents, stock, short_description, description,
                             images, attributes, variant_group, variant_label, featured, created_at, extra)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (slug) DO NOTHING`,
      params: [
        p.slug,
        p.sku ?? "",
        p.name,
        p.brand,
        p.category,
        toCents(p.price),
        p.promoPrice == null ? null : toCents(p.promoPrice),
        Math.max(0, p.stock | 0),
        p.shortDescription ?? "",
        p.description ?? "",
        p.images ?? [],
        p.attributes ?? {},
        v?.group ?? null,
        v?.label ?? null,
        !!p.featured,
        p.createdAt ?? new Date().toISOString(),
        // État affiché sur la fiche (valeurs de CONDITIONS : « Neuf », « Occasion »…)
        p.condition ? { condition: CONDITION_LABEL[p.condition] ?? p.condition } : {},
      ],
    });
  }
  return out;
}

export async function ensureAdmin(q: Query, email?: string, password?: string) {
  if (!email || !password) return false;
  const hash = await hashPassword(password);
  await q(
    `INSERT INTO admin_users (email, password_hash) VALUES ($1,$2)
     ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash`,
    [email.trim().toLowerCase(), hash],
  );
  return true;
}

export async function setupDatabase(db: Db, opts: { quiet?: boolean } = {}) {
  const log = opts.quiet ? () => {} : console.log;
  await applySchema(db);
  const [{ n }] = await db.query<{ n: number }>(`SELECT count(*) AS n FROM categories`);
  if (Number(n) === 0) {
    await db.batch(catalogStatements());
    log(`✓ Catalogue de départ chargé : ${(productsSeed as unknown[]).length} produits`);
  } else log("✓ Catalogue déjà présent (non modifié)");

  const [{ n: admins }] = await db.query<{ n: number }>(`SELECT count(*) AS n FROM admin_users`);
  if (Number(admins) === 0) {
    const ok = await ensureAdmin(db.query, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
    log(ok ? `✓ Administrateur créé : ${process.env.ADMIN_EMAIL}` : "! Aucun administrateur : définir ADMIN_EMAIL et ADMIN_PASSWORD puis relancer");
  }
}
