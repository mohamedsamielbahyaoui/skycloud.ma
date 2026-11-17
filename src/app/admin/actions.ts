"use server";

/** Actions du back-office. Chacune vérifie la session : une action serveur est un point d'entrée public. */
import { randomBytes } from "node:crypto";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { login, logout, requireAdmin, requireOwner } from "@/lib/auth";
import { getDb, toCents } from "@/lib/db";
import { resetDemoData } from "@/lib/db-setup";
import { slugify } from "@/lib/format";
import { ORDER_STATUSES, setOrderStatus, type OrderStatus } from "@/lib/orders";
import { getStore, isDemoMode, saveSetting } from "@/lib/store";
import { categorySchema, fieldErrors, firstError, loginSchema, productSchema, settingsSchema } from "@/lib/validation";

export type ActionResult = { ok: true; id?: number | string } | { ok: false; error: string; fields?: Record<string, string> };

/* ───────── Session ───────── */

export async function loginAction(_prev: { error?: string; email?: string } | undefined, formData: FormData): Promise<{ error?: string; email?: string }> {
  const email = String(formData.get("email") ?? "").slice(0, 200);
  const parsed = loginSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: firstError(parsed.error), email };
  const res = await login(parsed.data.email, parsed.data.password);
  if (!res.ok) return { error: res.error, email }; // l'e-mail saisi est conservé dans le formulaire
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

/* ───────── Images ───────── */

const IMAGE_MIMES = ["image/webp", "image/jpeg", "image/png"];

/** Enregistre une image envoyée en data-URL et renvoie son adresse (/media/…). */
async function storeDataUrl(dataUrl: string, allowed: string[], maxBytes: number): Promise<string> {
  const m = /^data:([a-z+/.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !allowed.includes(m[1])) throw new Error("Format d'image non accepté.");
  if (m[2].length * 0.75 > maxBytes) throw new Error(`Image trop lourde (maximum ${Math.round(maxBytes / 1024)} Ko).`);
  const id = randomBytes(12).toString("hex");
  await (await getDb()).query(`INSERT INTO media (id, mime, data) VALUES ($1,$2,$3)`, [id, m[1], m[2]]);
  return `/media/${id}`;
}

const isStoredUrl = (u: string) => /^\/(media|catalog|brand)\/[\w./-]+$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u);

/* ───────── Produits ───────── */

export async function saveProduct(id: number | null, payload: Record<string, unknown>): Promise<ActionResult> {
  await requireAdmin();
  const db = await getDb();
  try {
    const rawImages = Array.isArray(payload.images) ? (payload.images as unknown[]).slice(0, 10).map(String) : [];
    const images: string[] = [];
    for (const img of rawImages) {
      if (img.startsWith("data:")) images.push(await storeDataUrl(img, IMAGE_MIMES, 900 * 1024));
      else if (isStoredUrl(img)) images.push(img);
    }
    const name = String(payload.name ?? "");
    const parsed = productSchema.safeParse({ ...payload, images, slug: String(payload.slug || "") || slugify(name) });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error), fields: fieldErrors(parsed.error) };
    const p = parsed.data;

    const [cat] = await db.query(`SELECT 1 FROM categories WHERE slug = $1`, [p.category]);
    if (!cat) return { ok: false, error: "Catégorie inconnue.", fields: { category: "Catégorie inconnue." } };
    const [dup] = await db.query<{ id: number }>(`SELECT id FROM products WHERE slug = $1`, [p.slug]);
    if (dup && dup.id !== id) return { ok: false, error: "Cette adresse (URL) est déjà utilisée par un autre produit.", fields: { slug: "Déjà utilisée." } };

    // Marque : saisie libre, créée si elle n'existe pas encore
    const brandSlug = p.brand ? slugify(p.brand) : "";
    if (brandSlug) await db.query(`INSERT INTO brands (slug, name) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING`, [brandSlug, p.brand]);

    const values = [
      p.slug, p.sku, p.name, brandSlug, p.category, toCents(p.price), p.promoPrice == null ? null : toCents(p.promoPrice), p.stock,
      p.shortDescription, p.description, JSON.stringify(p.images), JSON.stringify(p.attributes), p.variantGroup, p.variantLabel, p.featured, p.active,
    ];
    let savedId = id;
    if (id) {
      await db.query(
        `UPDATE products SET slug=$1, sku=$2, name=$3, brand=$4, category=$5, price_cents=$6, promo_cents=$7, stock=$8, short_description=$9,
           description=$10, images=$11::text::jsonb, attributes=$12::text::jsonb, variant_group=$13, variant_label=$14, featured=$15, active=$16, updated_at=now()
         WHERE id=$17`,
        [...values, id],
      );
    } else {
      const [row] = await db.query<{ id: number }>(
        `INSERT INTO products (slug, sku, name, brand, category, price_cents, promo_cents, stock, short_description, description,
                               images, attributes, variant_group, variant_label, featured, active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::text::jsonb,$12::text::jsonb,$13,$14,$15,$16) RETURNING id`,
        values,
      );
      savedId = row.id;
    }
    revalidateTag("catalog");
    return { ok: true, id: savedId! };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

export async function quickUpdateProduct(id: number, patch: { price?: number; stock?: number; active?: boolean; featured?: boolean }): Promise<ActionResult> {
  await requireAdmin();
  const sets: string[] = [];
  const params: unknown[] = [];
  if (patch.price !== undefined) {
    if (!Number.isFinite(patch.price) || patch.price < 0 || patch.price > 1_000_000) return { ok: false, error: "Prix invalide." };
    sets.push(`price_cents = $${params.push(toCents(patch.price))}`);
    // Une promo devenue supérieure ou égale au nouveau prix n'a plus de sens
    sets.push(`promo_cents = CASE WHEN promo_cents >= $${params.length} THEN NULL ELSE promo_cents END`);
  }
  if (patch.stock !== undefined) {
    if (!Number.isInteger(patch.stock) || patch.stock < 0 || patch.stock > 100000) return { ok: false, error: "Stock invalide." };
    sets.push(`stock = $${params.push(patch.stock)}`);
  }
  if (patch.active !== undefined) sets.push(`active = $${params.push(!!patch.active)}`);
  if (patch.featured !== undefined) sets.push(`featured = $${params.push(!!patch.featured)}`);
  if (!sets.length) return { ok: true };
  await (await getDb()).query(`UPDATE products SET ${sets.join(", ")}, updated_at = now() WHERE id = $${params.push(id)}`, params);
  revalidateTag("catalog");
  return { ok: true };
}

export async function deleteProduct(id: number) {
  await requireAdmin();
  await (await getDb()).query(`DELETE FROM products WHERE id = $1`, [id]);
  revalidateTag("catalog");
  redirect("/admin/produits?ok=supprime");
}

/* ───────── Rayons ───────── */

export async function saveCategory(originalSlug: string | null, payload: Record<string, unknown>): Promise<ActionResult> {
  await requireAdmin();
  const db = await getDb();
  try {
    const name = String(payload.name ?? "");
    const parsed = categorySchema.safeParse({ ...payload, slug: originalSlug ?? slugify(name) });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const c = parsed.data;
    let image: string | null | undefined;
    if (typeof payload.image === "string" && payload.image.startsWith("data:")) image = await storeDataUrl(payload.image, IMAGE_MIMES, 900 * 1024);
    else if (payload.image === null) image = null;

    if (originalSlug) {
      await db.query(`UPDATE categories SET name=$2, position=$3, spec_keys=$4::text::jsonb, active=$5 ${image !== undefined ? ", image=$6" : ""} WHERE slug=$1`, [
        originalSlug, c.name, c.position, JSON.stringify(c.specKeys), c.active, ...(image !== undefined ? [image] : []),
      ]);
    } else {
      const [dup] = await db.query(`SELECT 1 FROM categories WHERE slug = $1`, [c.slug]);
      if (dup) return { ok: false, error: "Une catégorie porte déjà ce nom." };
      await db.query(`INSERT INTO categories (slug, name, image, position, spec_keys, active) VALUES ($1,$2,$3,$4,$5::text::jsonb,$6)`, [
        c.slug, c.name, image ?? null, c.position, JSON.stringify(c.specKeys), c.active,
      ]);
    }
    revalidateTag("catalog");
    return { ok: true, id: c.slug };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

export async function deleteCategory(slug: string): Promise<ActionResult> {
  await requireAdmin();
  const db = await getDb();
  const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM products WHERE category = $1`, [slug]);
  if (n > 0) return { ok: false, error: `Cette catégorie contient ${n} produit${n > 1 ? "s" : ""}. Déplacez-les ou supprimez-les d'abord.` };
  await db.query(`DELETE FROM categories WHERE slug = $1`, [slug]);
  revalidateTag("catalog");
  return { ok: true };
}

/* ───────── Commandes ───────── */

export async function changeOrderStatus(id: number, status: string): Promise<ActionResult> {
  await requireAdmin();
  if (!ORDER_STATUSES.includes(status as OrderStatus)) return { ok: false, error: "Statut inconnu." };
  try {
    await setOrderStatus(await getDb(), id, status as OrderStatus);
    revalidateTag("catalog"); // une annulation remet du stock
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Changement impossible." };
  }
}

/* ───────── Paramètres ───────── */

export async function saveSettings(payload: Record<string, unknown>): Promise<ActionResult> {
  await requireOwner();
  try {
    const parsed = settingsSchema.safeParse(payload);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error), fields: fieldErrors(parsed.error) };
    const s = parsed.data;
    const current = await getStore();

    // Logos : nouvelle image (data-URL), suppression (null) ou inchangé
    const logos = (payload.logos ?? {}) as { light?: string | null; dark?: string | null };
    const logo = async (next: string | null | undefined, cur: string | null) => {
      if (next === undefined) return cur;
      if (next === null) return null;
      if (next.startsWith("data:")) return storeDataUrl(next, [...IMAGE_MIMES, "image/svg+xml"], 400 * 1024);
      return cur;
    };
    await saveSetting("identity", { ...s.identity, logoLight: await logo(logos.light, current.identity.logoLight), logoDark: await logo(logos.dark, current.identity.logoDark) });
    await saveSetting("theme", s.theme);
    await saveSetting("contact", s.contact);
    await saveSetting("commerce", s.commerce);
    // Photos d'accueil : nouvelle image (data-URL), retour à la photo d'origine (null) ou inchangé
    const sent = (payload.scenes ?? {}) as Record<string, string | null | undefined>;
    const scenes: Record<string, string | null> = { ...(current.home.scenes ?? {}) };
    for (const k of ["hero", "nouveautes", "contact", "store"]) {
      if (sent[k] === null) scenes[k] = null;
      else if (typeof sent[k] === "string" && sent[k]!.startsWith("data:")) scenes[k] = await storeDataUrl(sent[k]!, IMAGE_MIMES, 1200 * 1024);
    }
    await saveSetting("home", { ...current.home, messages: s.messages, scenes });
    await saveSetting("legal", s.legal);
    revalidateTag("store");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

/** Démo uniquement : efface les commandes fictives et recharge le catalogue de départ. */
export async function resetDemo(): Promise<ActionResult> {
  await requireOwner();
  if (!isDemoMode()) return { ok: false, error: "Disponible uniquement en mode démonstration." };
  await resetDemoData(await getDb());
  revalidateTag("catalog");
  return { ok: true };
}

/** Logo d'une marque : nouvelle image (data-URL) ou suppression (null). */
export async function saveBrandLogo(slug: string, dataUrl: string | null): Promise<ActionResult> {
  await requireAdmin();
  try {
    const logo = dataUrl ? await storeDataUrl(dataUrl, [...IMAGE_MIMES, "image/svg+xml"], 400 * 1024) : null;
    await (await getDb()).query(`UPDATE brands SET logo = $2 WHERE slug = $1`, [String(slug), logo]);
    revalidateTag("catalog");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}
