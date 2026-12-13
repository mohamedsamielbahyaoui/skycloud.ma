"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireManager } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { parseBool, parseNumber } from "@/lib/csv";
import { fromCents, getDb, toCents, type Statement } from "@/lib/db";
import { slugify } from "@/lib/format";
import { stockLogStatement } from "@/lib/stock";

type Cell = string | number | boolean | null;
export type ImportChange = { slug: string; name: string; isNew: boolean; changes: { field: string; from: string; to: string }[] };
export type ImportPreview = { ok: true; changes: ImportChange[]; created: number; updated: number; unchanged: number } | { ok: false; error: string; errors?: string[] };

/** Stock donné à un nouveau produit quand la colonne « stock » est vide. */
const DEFAULT_STOCK = 10;

type Line = { slug: string; isNew: boolean; name?: string; sku?: string; brand?: string; category?: string; price: number | null; promo: number | null | undefined; stock: number | null; active?: boolean; featured?: boolean };
type Current = { id: number; slug: string; name: string; sku: string; brand: string; category: string; price_cents: number; promo_cents: number | null; stock: number; active: boolean; featured: boolean };

const fmt = (v: number | null | undefined) => (v == null ? "—" : `${v.toLocaleString("fr-FR")} DH`);

/** Lit et vérifie le fichier (lignes déjà découpées, CSV ou Excel). Rien n'est écrit. */
async function analyze(rows: Cell[][]) {
  const str = (c: Cell | undefined) => (c == null ? undefined : String(c).trim());
  if (!Array.isArray(rows) || rows.length < 2) return { error: "Le fichier ne contient aucune ligne de produit." } as const;
  if (rows.length > 5001) return { error: "5 000 lignes maximum par import." } as const;
  const head = rows[0].map((h) => String(h ?? "").trim().toLowerCase());
  const col = (name: string) => head.indexOf(name);
  if (col("slug") < 0) return { error: "Colonne « slug » introuvable : partez du fichier exporté (Exporter le catalogue)." } as const;

  const db = await getDb();
  const current = new Map((await db.query<Current>(`SELECT id, slug, name, sku, brand, category, price_cents, promo_cents, stock, active, featured FROM products`)).map((r) => [r.slug, r]));
  const cats = new Set((await db.query<{ slug: string }>(`SELECT slug FROM categories`)).map((r) => r.slug));
  const lines: Line[] = [];
  const errors: string[] = [];
  rows.slice(1).forEach((r, i) => {
    const n = i + 2;
    if (!r || r.every((c) => c == null || String(c).trim() === "")) return;
    const get = (name: string) => (col(name) >= 0 ? str(r[col(name)]) : undefined);
    const slug = slugify(get("slug") ?? "");
    if (!slug) return errors.push(`Ligne ${n} : slug manquant.`);
    const price = parseNumber(get("prix"));
    const promoRaw = get("prix_promo");
    const promo = promoRaw === undefined ? undefined : parseNumber(promoRaw);
    const stock = parseNumber(get("stock"));
    const isNew = !current.has(slug);
    const category = get("categorie") || undefined;
    if (Number.isNaN(price) || (price !== null && (price < 0 || price > 1_000_000))) errors.push(`Ligne ${n} : prix invalide.`);
    const refPrice = price ?? (current.get(slug) ? fromCents(current.get(slug)!.price_cents) : null);
    if (Number.isNaN(promo) || (typeof promo === "number" && refPrice !== null && promo >= refPrice)) errors.push(`Ligne ${n} : le prix promo doit être inférieur au prix.`);
    if (Number.isNaN(stock) || (stock !== null && (stock < 0 || !Number.isInteger(stock)))) errors.push(`Ligne ${n} : stock invalide.`);
    if (category && !cats.has(category)) errors.push(`Ligne ${n} : catégorie « ${category} » inconnue.`);
    if (isNew && (!get("nom") || !category || price === null)) errors.push(`Ligne ${n} : nouveau produit, les colonnes nom, categorie et prix sont obligatoires.`);
    lines.push({ slug, isNew, name: get("nom") || undefined, sku: get("reference"), brand: get("marque"), category, price, promo, stock, active: col("actif") >= 0 ? parseBool(get("actif"), true) : undefined, featured: col("a_la_une") >= 0 ? parseBool(get("a_la_une"), false) : undefined });
  });
  if (errors.length) return { error: `${errors.length} erreur(s) dans le fichier : rien n'a été modifié.`, errors: errors.slice(0, 30) } as const;

  const changes: ImportChange[] = [];
  let unchanged = 0;
  for (const l of lines) {
    const cur = current.get(l.slug);
    if (!cur) {
      changes.push({ slug: l.slug, name: l.name!, isNew: true, changes: [{ field: "Nouveau produit", from: "", to: `${fmt(l.price)} · stock ${l.stock ?? DEFAULT_STOCK}${l.active === false ? " · masqué" : ""}` }] });
      continue;
    }
    const c: ImportChange["changes"] = [];
    if (l.name && l.name !== cur.name) c.push({ field: "Nom", from: cur.name, to: l.name });
    if (l.price !== null && toCents(l.price) !== cur.price_cents) c.push({ field: "Prix", from: fmt(fromCents(cur.price_cents)), to: fmt(l.price) });
    if (l.promo !== undefined && (l.promo === null ? null : toCents(l.promo)) !== cur.promo_cents) c.push({ field: "Prix promo", from: fmt(cur.promo_cents == null ? null : fromCents(cur.promo_cents)), to: fmt(l.promo) });
    if (l.stock !== null && l.stock !== cur.stock) c.push({ field: "Stock", from: String(cur.stock), to: String(l.stock) });
    if (l.active !== undefined && l.active !== cur.active) c.push({ field: "Visible", from: cur.active ? "oui" : "non", to: l.active ? "oui" : "non" });
    if (l.featured !== undefined && l.featured !== cur.featured) c.push({ field: "Vedette", from: cur.featured ? "oui" : "non", to: l.featured ? "oui" : "non" });
    if (l.category && l.category !== cur.category) c.push({ field: "Catégorie", from: cur.category, to: l.category });
    if (c.length) changes.push({ slug: l.slug, name: cur.name, isNew: false, changes: c });
    else unchanged++;
  }
  return { lines, current, changes, unchanged } as const;
}

export async function previewImport(rows: Cell[][]): Promise<ImportPreview> {
  await requireManager();
  const a = await analyze(rows);
  if ("error" in a) return { ok: false, error: a.error!, errors: "errors" in a ? [...(a.errors ?? [])] : undefined };
  return { ok: true, changes: a.changes, created: a.changes.filter((c) => c.isNew).length, updated: a.changes.filter((c) => !c.isNew).length, unchanged: a.unchanged };
}

/** Applique l'import (tout ou rien) après une sauvegarde de l'état actuel des produits concernés. */
export async function applyImport(rows: Cell[][]): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const me = await requireManager();
  const a = await analyze(rows);
  if ("error" in a) return { ok: false, error: a.error! };
  const touched = new Set(a.changes.map((c) => c.slug));
  const lines = a.lines.filter((l) => touched.has(l.slug));
  if (!lines.length) return { ok: false, error: "Aucun changement à importer." };
  const db = await getDb();
  let created = 0;
  let updated = 0;
  const statements: Statement[] = [];
  // Sauvegarde avant import : permet d'annuler le dernier import
  const before = lines.filter((l) => !l.isNew).map((l) => a.current.get(l.slug)!);
  statements.push({
    text: `INSERT INTO import_backups (created_by, products, created_slugs) VALUES ($1, $2, $3)`,
    params: [me.email, before, lines.filter((l) => l.isNew).map((l) => l.slug)],
  });
  for (const l of lines) {
    const brand = l.brand ? slugify(l.brand) : "";
    if (brand) statements.push({ text: `INSERT INTO brands (slug, name) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING`, params: [brand, l.brand] });
    if (l.isNew) {
      statements.push({
        text: `INSERT INTO products (slug, sku, name, brand, category, price_cents, promo_cents, stock, active, featured) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        params: [l.slug, l.sku ?? "", l.name, brand, l.category, toCents(l.price!), typeof l.promo === "number" ? toCents(l.promo) : null, l.stock ?? DEFAULT_STOCK, l.active ?? true, l.featured ?? false],
      });
      statements.push(stockLogStatement({ slug: l.slug }, l.stock ?? DEFAULT_STOCK, "creation", { note: "Import" }));
      created++;
    } else {
      const cur = a.current.get(l.slug)!;
      statements.push({
        text: `UPDATE products SET name = coalesce($2, name), price_cents = coalesce($3, price_cents),
             promo_cents = CASE WHEN $4 THEN $5 ELSE promo_cents END,
             stock = coalesce($6, stock), active = coalesce($7, active), featured = coalesce($8, featured),
             category = coalesce($9, category), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE slug = $1`,
        params: [l.slug, l.name ?? null, l.price === null ? null : toCents(l.price), l.promo !== undefined, typeof l.promo === "number" ? toCents(l.promo) : null, l.stock, l.active ?? null, l.featured ?? null, l.category ?? null],
      });
      if (l.stock !== null && l.stock !== cur.stock) statements.push(stockLogStatement(cur.id, l.stock - cur.stock, "ajustement", { note: "Import" }));
      updated++;
    }
  }
  await db.batch(statements);  revalidateTag("catalog");
  revalidatePath("/admin/produits");
  await audit("import.produits", `${updated} mis à jour, ${created} créé(s)`);
  return { ok: true, message: `Import terminé : ${updated} produit${updated > 1 ? "s" : ""} mis à jour, ${created} créé${created > 1 ? "s" : ""}.` };
}

/** Annule le dernier import : remet les produits modifiés dans leur état d'avant et retire ceux qu'il avait créés. */
export async function undoLastImport(): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  await requireManager();
  const db = await getDb();
  const [b] = await db.query<{ id: number; products: Current[]; created_slugs: string[] }>(`SELECT * FROM import_backups WHERE undone_at IS NULL ORDER BY id DESC LIMIT 1`);
  if (!b) return { ok: false, error: "Aucun import à annuler." };
  const statements: Statement[] = [];
  for (const p of b.products) {
    const [cur] = await db.query<{ stock: number }>(`SELECT stock FROM products WHERE id = $1`, [p.id]);
    statements.push({
      text: `UPDATE products SET name=$2, price_cents=$3, promo_cents=$4, stock=$5, active=$6, featured=$7, category=$8, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id=$1`,
      params: [p.id, p.name, p.price_cents, p.promo_cents, p.stock, p.active, p.featured, p.category],
    });
    if (cur && cur.stock !== p.stock) statements.push(stockLogStatement(p.id, p.stock - cur.stock, "ajustement", { note: "Annulation d'import" }));
  }
  if (b.created_slugs.length)
    statements.push({ text: `DELETE FROM products WHERE slug IN (SELECT value FROM json_each($1)) AND NOT EXISTS (SELECT 1 FROM order_items i WHERE i.product_id = products.id)`, params: [b.created_slugs] });
  statements.push({ text: `UPDATE import_backups SET undone_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1`, params: [b.id] });
  await db.batch(statements);  revalidateTag("catalog");
  revalidatePath("/admin/produits");
  await audit("import.produits", "import annulé", `${b.products.length} produit(s) restauré(s), ${b.created_slugs.length} retiré(s)`);
  return { ok: true, message: `Dernier import annulé : ${b.products.length} produit(s) restauré(s), ${b.created_slugs.length} retiré(s).` };
}
