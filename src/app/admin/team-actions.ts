"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireManager, requireOwner, ROLE_LABELS } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { parseBool, parseCsv, parseNumber } from "@/lib/csv";
import { getDb, toCents, type Statement } from "@/lib/db";
import { slugify } from "@/lib/format";
import { hashPassword, verifyPassword } from "@/lib/password";

type Result = { ok: true; message?: string } | { ok: false; error: string };

const userSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(10, "Mot de passe : 10 caractères minimum.").max(200),
  role: z.enum(["admin", "gestionnaire", "employe"]),
});

export async function createUser(payload: unknown): Promise<Result> {
  await requireOwner();
  const p = userSchema.safeParse(payload);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const db = await getDb();
  const [dup] = await db.query(`SELECT 1 FROM admin_users WHERE email = $1`, [p.data.email]);
  if (dup) return { ok: false, error: "Un compte existe déjà avec cet e-mail." };
  await db.query(`INSERT INTO admin_users (email, password_hash, role) VALUES ($1,$2,$3)`, [p.data.email, await hashPassword(p.data.password), p.data.role]);
  await audit("acces.cree", p.data.email, ROLE_LABELS[p.data.role]);
  revalidatePath("/admin/utilisateurs");
  return { ok: true, message: "Compte créé." };
}

export async function deleteUser(id: number): Promise<Result> {
  const me = await requireOwner();
  if (id === me.id) return { ok: false, error: "Vous ne pouvez pas supprimer votre propre compte." };
  const db = await getDb();
  const [u] = await db.query<{ email: string }>(`SELECT email FROM admin_users WHERE id = $1`, [Number(id)]);
  await db.query(`DELETE FROM admin_users WHERE id = $1`, [Number(id)]);
  await audit("acces.retire", u?.email ?? `#${id}`);
  revalidatePath("/admin/utilisateurs");
  return { ok: true, message: "Compte supprimé." };
}

export async function changeMyPassword(payload: { current?: string; next?: string }): Promise<Result> {
  const me = await requireAdmin();
  const next = String(payload.next ?? "");
  if (next.length < 10) return { ok: false, error: "Nouveau mot de passe : 10 caractères minimum." };
  const db = await getDb();
  const [u] = await db.query<{ password_hash: string }>(`SELECT password_hash FROM admin_users WHERE id = $1`, [me.id]);
  if (!u || !(await verifyPassword(String(payload.current ?? ""), u.password_hash))) return { ok: false, error: "Mot de passe actuel incorrect." };
  await db.query(`UPDATE admin_users SET password_hash = $2 WHERE id = $1`, [me.id, await hashPassword(next)]);
  return { ok: true, message: "Mot de passe modifié." };
}

/**
 * Import CSV des produits (même format que l'export). Colonne « slug » obligatoire.
 * Produit existant : met à jour nom, prix, promo, stock, visibilité. Nouveau slug : crée le produit (nom et catégorie requis).
 * Tout est validé avant d'écrire : en cas d'erreur, rien n'est modifié.
 */
export async function importProducts(text: string): Promise<Result> {
  await requireManager();
  if (text.length > 2_000_000) return { ok: false, error: "Fichier trop volumineux (2 Mo maximum)." };
  const rows = parseCsv(text);
  if (rows.length < 2) return { ok: false, error: "Le fichier est vide." };
  const head = rows[0].map((h) => h.toLowerCase());
  const col = (name: string) => head.indexOf(name);
  if (col("slug") < 0) return { ok: false, error: "Colonne « slug » introuvable : partez du fichier exporté." };
  if (rows.length > 5001) return { ok: false, error: "5 000 lignes maximum par import." };

  const db = await getDb();
  const existing = new Set((await db.query<{ slug: string }>(`SELECT slug FROM products`)).map((r) => r.slug));
  const cats = new Set((await db.query<{ slug: string }>(`SELECT slug FROM categories`)).map((r) => r.slug));
  type Line = { slug: string; isNew: boolean; name?: string; sku?: string; brand?: string; category?: string; price: number | null; promo: number | null | undefined; stock: number | null; active?: boolean; featured?: boolean };
  const lines: Line[] = [];
  const errors: string[] = [];
  rows.slice(1).forEach((r, i) => {
    const n = i + 2;
    const get = (name: string) => (col(name) >= 0 ? r[col(name)] : undefined);
    const slug = slugify(get("slug") ?? "");
    if (!slug) return errors.push(`Ligne ${n} : slug manquant.`);
    const price = parseNumber(get("prix"));
    const promoRaw = get("prix_promo");
    const promo = promoRaw === undefined ? undefined : parseNumber(promoRaw);
    const stock = parseNumber(get("stock"));
    const isNew = !existing.has(slug);
    const category = get("categorie") || undefined;
    if (Number.isNaN(price) || (price !== null && (price < 0 || price > 1_000_000))) errors.push(`Ligne ${n} : prix invalide.`);
    if (Number.isNaN(promo) || (typeof promo === "number" && price !== null && promo >= price)) errors.push(`Ligne ${n} : le prix promo doit être inférieur au prix.`);
    if (Number.isNaN(stock) || (stock !== null && (stock < 0 || !Number.isInteger(stock)))) errors.push(`Ligne ${n} : stock invalide.`);
    if (category && !cats.has(category)) errors.push(`Ligne ${n} : catégorie « ${category} » inconnue.`);
    if (isNew && (!get("nom") || !category || price === null)) errors.push(`Ligne ${n} : nouveau produit, les colonnes nom, categorie et prix sont obligatoires.`);
    lines.push({ slug, isNew, name: get("nom") || undefined, sku: get("reference"), brand: get("marque"), category, price, promo, stock, active: col("actif") >= 0 ? parseBool(get("actif"), true) : undefined, featured: col("a_la_une") >= 0 ? parseBool(get("a_la_une"), false) : undefined });
  });
  if (errors.length) return { ok: false, error: errors.slice(0, 6).join(" ") + (errors.length > 6 ? ` (+ ${errors.length - 6} autres)` : "") };

  let created = 0;
  let updated = 0;
  const statements: Statement[] = [];
  for (const l of lines) {
    const brand = l.brand ? slugify(l.brand) : "";
    if (brand) statements.push({ text: `INSERT INTO brands (slug, name) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING`, params: [brand, l.brand] });
    if (l.isNew) {
      statements.push({
        text: `INSERT INTO products (slug, sku, name, brand, category, price_cents, promo_cents, stock, active, featured) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        params: [l.slug, l.sku ?? "", l.name, brand, l.category, toCents(l.price!), typeof l.promo === "number" ? toCents(l.promo) : null, l.stock ?? 0, l.active ?? true, l.featured ?? false],
      });
      created++;
    } else {
      statements.push({
        text: `UPDATE products SET name = coalesce($2, name), price_cents = coalesce($3, price_cents),
             promo_cents = CASE WHEN $4 THEN $5 ELSE promo_cents END,
             stock = coalesce($6, stock), active = coalesce($7, active), featured = coalesce($8, featured),
             category = coalesce($9, category), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE slug = $1`,
        params: [l.slug, l.name ?? null, l.price === null ? null : toCents(l.price), l.promo !== undefined, typeof l.promo === "number" ? toCents(l.promo) : null, l.stock, l.active ?? null, l.featured ?? null, l.category ?? null],
      });
      updated++;
    }
  }
  await db.batch(statements);  revalidateTag("catalog");
  revalidatePath("/admin/produits");
  await audit("import.produits", `${updated} mis à jour, ${created} créé(s)`);
  return { ok: true, message: `${updated} produit${updated > 1 ? "s" : ""} mis à jour, ${created} créé${created > 1 ? "s" : ""}.` };
}
