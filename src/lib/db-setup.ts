/**
 * Prépare une base : crée les tables, charge le catalogue de départ (catalog/data/*.json)
 * si la base est vide, et crée le compte administrateur défini dans l'environnement.
 */
import productsSeed from "@catalog/data/products.json";
import categoriesSeed from "@catalog/data/categories.json";
import brandsSeed from "@catalog/data/brands.json";
import { applySchema, toCents, type Db, type Query } from "./db";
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

export async function seedCatalog(q: Query) {
  const products = productsSeed as unknown as SeedProduct[];
  for (const [i, c] of (categoriesSeed as { slug: string; name: string; image: string | null; specKeys: string[] }[]).entries()) {
    await q(
      `INSERT INTO categories (slug, name, image, position, spec_keys) VALUES ($1,$2,$3,$4,$5::text::jsonb) ON CONFLICT (slug) DO NOTHING`,
      [c.slug, c.name, c.image, i, JSON.stringify(c.specKeys ?? [])],
    );
  }
  for (const b of brandsSeed as { slug: string; name: string }[]) {
    await q(`INSERT INTO brands (slug, name) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING`, [b.slug, b.name]);
  }
  const variants = deriveVariants(products);
  for (const p of products) {
    const v = variants.get(p.slug);
    await q(
      `INSERT INTO products (slug, sku, name, brand, category, price_cents, promo_cents, stock, short_description, description,
                             images, attributes, variant_group, variant_label, featured, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::text::jsonb,$12::text::jsonb,$13,$14,$15,$16)
       ON CONFLICT (slug) DO NOTHING`,
      [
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
        JSON.stringify(p.images ?? []),
        JSON.stringify(p.attributes ?? {}),
        v?.group ?? null,
        v?.label ?? null,
        !!p.featured,
        p.createdAt ?? new Date().toISOString(),
      ],
    );
  }
  return products.length;
}

export async function ensureAdmin(q: Query, email?: string, password?: string) {
  if (!email || !password) return false;
  const hash = await hashPassword(password);
  await q(
    `INSERT INTO admin_users (email, password_hash) VALUES ($1,$2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [email.trim().toLowerCase(), hash],
  );
  return true;
}

export async function setupDatabase(db: Db, opts: { quiet?: boolean } = {}) {
  const log = opts.quiet ? () => {} : console.log;
  await applySchema(db);
  const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM categories`);
  if (n === 0) {
    const count = await db.tx((q) => seedCatalog(q));
    log(`✓ Catalogue de départ chargé : ${count} produits`);
  } else log("✓ Catalogue déjà présent (non modifié)");

  const [{ n: admins }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM admin_users`);
  if (admins === 0) {
    const ok = await ensureAdmin(db.query, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
    log(ok ? `✓ Administrateur créé : ${process.env.ADMIN_EMAIL}` : "! Aucun administrateur : définir ADMIN_EMAIL et ADMIN_PASSWORD puis relancer");
  }
}

/** Démo uniquement : supprime les commandes et recharge le catalogue de départ. */
export async function resetDemoData(db: Db) {
  await db.tx(async (q) => {
    await q(`DELETE FROM order_items`);
    await q(`DELETE FROM orders`);
    await q(`DELETE FROM products`);
    await q(`DELETE FROM categories`);
    await q(`DELETE FROM brands`);
    await seedCatalog(q);
  });
}
