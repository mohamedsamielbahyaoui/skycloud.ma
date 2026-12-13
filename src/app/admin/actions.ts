"use server";

import { IMAGE_MIMES, isStoredUrl, storeDataUrl } from "@/lib/media";

/** Actions du back-office. Chacune vérifie la session : une action serveur est un point d'entrée public. */
import { audit } from "@/lib/audit";
import { STATUS_LABELS } from "@/lib/order-status";
import { logStock, stockLogStatement } from "@/lib/stock";
import { normalizeCode } from "@/lib/promo";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { login, logout, requireAdmin, requireOwner, requireManager, loginSecondFactor } from "@/lib/auth";
import { getDb, toCents, type Statement } from "@/lib/db";
import { slugify } from "@/lib/format";
import { HOME_CATEGORIES_MAX } from "@/lib/home-categories";
import { ORDER_STATUSES, recordReturn, setOrderStatus, updateOrderMeta, type OrderStatus } from "@/lib/orders";
import { getStore, saveSetting } from "@/lib/store";
import { promoSchema, categorySchema, fieldErrors, firstError, loginSchema, productSchema, settingsSchema } from "@/lib/validation";

export type ActionResult = { ok: true; id?: number | string } | { ok: false; error: string; fields?: Record<string, string> };

/* ───────── Session ───────── */

type LoginState = { error?: string; email?: string; twoFactor?: boolean } | undefined;

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  // Deuxième étape : code de l'application d'authentification
  if (formData.get("step") === "code") {
    const res = await loginSecondFactor(String(formData.get("code") ?? ""));
    if (!res.ok) return res.expired ? { error: res.error } : { error: res.error, twoFactor: true };
    redirect("/admin");
  }
  const email = String(formData.get("email") ?? "").slice(0, 200);
  const parsed = loginSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: firstError(parsed.error), email };
  const res = await login(parsed.data.email, parsed.data.password);
  if (!res.ok) return res.twoFactor ? { twoFactor: true, email } : { error: res.error, email }; // l'e-mail saisi est conservé dans le formulaire
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

/* ───────── Images ───────── */

// Images : voir src/lib/media.ts (storeDataUrl, isStoredUrl)

const orderRef = async (id: number) => {
  const [o] = await (await getDb()).query<{ number: string }>(`SELECT number FROM orders WHERE id = $1`, [id]);
  return o?.number ?? `#${id}`;
};

/* ───────── Produits ───────── */

export async function saveProduct(id: number | null, payload: Record<string, unknown>): Promise<ActionResult> {
  await requireManager();
  const db = await getDb();
  try {
    const rawImages = Array.isArray(payload.images) ? (payload.images as unknown[]).slice(0, 10).map(String) : [];
    const images: string[] = [];
    for (const img of rawImages) {
      if (img.startsWith("data:")) images.push(await storeDataUrl(img, IMAGE_MIMES, 900 * 1024));
      else if (isStoredUrl(img)) images.push(img);
    }
    const name = String(payload.name ?? "");
    // Informations complémentaires : on ne garde que les champs remplis ; image détourée envoyée comme les photos
    const rawExtra = (payload.extra && typeof payload.extra === "object" ? payload.extra : {}) as Record<string, unknown>;
    const extraIn: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawExtra)) if (v !== "" && v != null) extraIn[k] = v;
    if (typeof extraIn.cutout === "string") {
      if (extraIn.cutout.startsWith("data:")) extraIn.cutout = await storeDataUrl(extraIn.cutout, IMAGE_MIMES, 900 * 1024);
      else if (!isStoredUrl(extraIn.cutout)) delete extraIn.cutout;
    }
    const parsed = productSchema.safeParse({ ...payload, extra: extraIn, images, slug: String(payload.slug || "") || slugify(name) });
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
      JSON.stringify(p.extra),
    ];
    let savedId = id;
    const [before] = id ? await db.query<{ stock: number }>(`SELECT stock FROM products WHERE id = $1`, [id]) : [];
    if (id) {
      await db.query(
        `UPDATE products SET slug=$1, sku=$2, name=$3, brand=$4, category=$5, price_cents=$6, promo_cents=$7, stock=$8, short_description=$9,
           description=$10, images=$11, attributes=$12, variant_group=$13, variant_label=$14, featured=$15, active=$16,
           extra=$17, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id=$18`,
        [...values, id],
      );
    } else {
      const [row] = await db.query<{ id: number }>(
        `INSERT INTO products (slug, sku, name, brand, category, price_cents, promo_cents, stock, short_description, description,
                               images, attributes, variant_group, variant_label, featured, active, extra)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
        values,
      );
      savedId = row.id;
    }
    await audit(id ? "produit.modifie" : "produit.cree", p.name);
    if (!id) await logStock(db.query, savedId!, p.stock, "creation");
    else if (before && before.stock !== p.stock) await logStock(db.query, id, p.stock - before.stock, "ajustement", { note: "Fiche produit" });
    revalidateTag("catalog");
    return { ok: true, id: savedId! };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

export async function quickUpdateProduct(id: number, patch: { price?: number; stock?: number; active?: boolean; featured?: boolean }): Promise<ActionResult> {
  await requireManager();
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
  const db = await getDb();
  const [before] = patch.stock !== undefined ? await db.query<{ stock: number }>(`SELECT stock FROM products WHERE id = $1`, [id]) : [];
  await db.query(`UPDATE products SET ${sets.join(", ")}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $${params.push(id)}`, params);
  if (before && patch.stock !== undefined && before.stock !== patch.stock) await logStock(db.query, id, patch.stock - before.stock, "ajustement", { note: "Liste des produits" });
  const [pn] = await db.query<{ name: string }>(`SELECT name FROM products WHERE id = $1`, [id]);
  await audit(
    patch.price !== undefined ? "produit.prix" : patch.stock !== undefined ? "produit.stock" : "produit.visibilite",
    pn?.name ?? `#${id}`,
    patch.price !== undefined ? `${patch.price} DH` : patch.stock !== undefined ? `${patch.stock} en stock` : patch.active !== undefined ? (patch.active ? "visible" : "masqué") : patch.featured ? "en vedette" : "retiré de la vedette",
  );
  revalidateTag("catalog");
  return { ok: true };
}

/** Copie d'un produit (masquée, « (copie) ») pour créer vite une configuration proche. */
export async function duplicateProduct(id: number): Promise<ActionResult> {
  await requireManager();
  const db = await getDb();
  const [p] = await db.query<{ slug: string; sku: string; name: string }>(`SELECT slug, sku, name FROM products WHERE id = $1`, [id]);
  if (!p) return { ok: false, error: "Produit introuvable." };
  let slug = `${p.slug}-copie`;
  for (let n = 2; (await db.query(`SELECT 1 FROM products WHERE slug = $1`, [slug])).length; n++) slug = `${p.slug}-copie-${n}`;
  const [row] = await db.query<{ id: number }>(
    `INSERT INTO products (slug, sku, name, brand, category, price_cents, promo_cents, stock, short_description, description, images, attributes,
                           variant_group, variant_label, featured, active, extra)
     SELECT $2, CASE WHEN sku = '' THEN '' ELSE sku || '-COPIE' END, name || ' (copie)', brand, category, price_cents, promo_cents, stock, short_description,
            description, images, attributes, variant_group, variant_label, false, false, extra
     FROM products WHERE id = $1 RETURNING id`,
    [id, slug],
  );
  await audit("produit.duplique", p.name);
  revalidateTag("catalog");
  return { ok: true, id: row.id };
}

/** Actions groupées sur plusieurs produits. */
export async function bulkProducts(ids: number[], action: "show" | "hide" | "feature" | "unfeature" | "delete"): Promise<ActionResult> {
  await requireManager();
  const list = ids.filter((n) => Number.isInteger(n)).slice(0, 500);
  if (!list.length) return { ok: false, error: "Aucun produit sélectionné." };
  const db = await getDb();
  const sql = {
    show: `UPDATE products SET active = true, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id IN (SELECT value FROM json_each($1))`,
    hide: `UPDATE products SET active = false, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id IN (SELECT value FROM json_each($1))`,
    feature: `UPDATE products SET featured = true, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id IN (SELECT value FROM json_each($1))`,
    unfeature: `UPDATE products SET featured = false, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id IN (SELECT value FROM json_each($1))`,
    delete: `DELETE FROM products WHERE id IN (SELECT value FROM json_each($1))`,
  }[action];
  if (!sql) return { ok: false, error: "Action inconnue." };
  await db.query(sql, [list]);
  await audit("produits.groupe", `${list.length} produit(s)`, { show: "publiés", hide: "masqués", feature: "mis en vedette", unfeature: "retirés de la vedette", delete: "supprimés" }[action]);
  revalidateTag("catalog");
  return { ok: true };
}

/** Page Stock : nouvelles quantités enregistrées en une fois, avec un motif. */
export async function saveStockLevels(changes: { id: number; stock: number }[], reason: "reception" | "ajustement", note: string): Promise<ActionResult> {
  await requireAdmin();
  const db = await getDb();
  const list = changes.filter((c) => Number.isInteger(c.id) && Number.isInteger(c.stock) && c.stock >= 0 && c.stock <= 100000).slice(0, 500);
  if (!list.length) return { ok: false, error: "Aucune quantité modifiée." };
  const ids = list.map((c) => c.id);
  const current = await db.query<{ id: number; stock: number }>(`SELECT id, stock FROM products WHERE id IN (SELECT value FROM json_each($1))`, [ids]);
  const before = new Map(current.map((r) => [r.id, r.stock]));
  const statements: Statement[] = [];
  for (const c of list) {
    const old = before.get(c.id);
    if (old === undefined || old === c.stock) continue;
    statements.push({ text: `UPDATE products SET stock = $2, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1`, params: [c.id, c.stock] });
    statements.push(stockLogStatement(c.id, c.stock - old, reason === "reception" ? "reception" : "ajustement", { note: String(note ?? "") }));
  }
  if (statements.length) await db.batch(statements);
  await audit("stock.enregistre", `${list.length} produit(s)`, `${reason === "reception" ? "Réception fournisseur" : "Ajustement"}${note ? ` · ${note}` : ""}`);
  revalidateTag("catalog");
  return { ok: true };
}

/* ───────── Codes de réduction ───────── */

export async function savePromo(original: string | null, payload: Record<string, unknown>): Promise<ActionResult> {
  await requireManager();
  const parsed = promoSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fields: fieldErrors(parsed.error) };
  const p = parsed.data;
  const db = await getDb();
  if (original !== p.code) {
    const [dup] = await db.query(`SELECT 1 FROM promo_codes WHERE code = $1`, [p.code]);
    if (dup) return { ok: false, error: "Ce code existe déjà.", fields: { code: "Ce code existe déjà." } };
  }
  const values = [p.code, p.kind, p.kind === "shipping" ? 0 : p.value, Math.round(p.minAmount * 100), p.startsOn || null, p.endsOn || null, p.maxUses, JSON.stringify(p.categories), p.active];
  if (original) {
    await db.query(
      `UPDATE promo_codes SET code=$1, kind=$2, value=$3, min_cents=$4, starts_on=$5, ends_on=$6, max_uses=$7, categories=$8, active=$9 WHERE code=$10`,
      [...values, normalizeCode(original)],
    );
  } else {
    await db.query(
      `INSERT INTO promo_codes (code, kind, value, min_cents, starts_on, ends_on, max_uses, categories, active) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      values,
    );
  }
  await audit("promo.enregistre", p.code, p.kind === "percent" ? `−${p.value} %` : p.kind === "fixed" ? `−${p.value} DH` : "Livraison offerte");
  return { ok: true, id: p.code };
}

export async function deletePromo(code: string): Promise<ActionResult> {
  await requireManager();
  await (await getDb()).query(`DELETE FROM promo_codes WHERE code = $1`, [normalizeCode(code)]);
  await audit("promo.supprime", normalizeCode(code));
  return { ok: true };
}

export async function togglePromo(code: string, active: boolean): Promise<ActionResult> {
  await requireManager();
  await (await getDb()).query(`UPDATE promo_codes SET active = $2 WHERE code = $1`, [normalizeCode(code), !!active]);
  await audit("promo.active", normalizeCode(code), active ? "activé" : "désactivé");
  return { ok: true };
}

export async function deleteProduct(id: number) {
  await requireManager();
  const db = await getDb();
  const [pn] = await db.query<{ name: string }>(`SELECT name FROM products WHERE id = $1`, [id]);
  await db.query(`DELETE FROM products WHERE id = $1`, [id]);
  await audit("produit.supprime", pn?.name ?? `#${id}`);
  revalidateTag("catalog");
  redirect("/admin/produits?ok=supprime");
}

/* ───────── Rayons ───────── */

export async function saveCategory(originalSlug: string | null, payload: Record<string, unknown>): Promise<ActionResult> {
  await requireManager();
  const db = await getDb();
  try {
    const name = String(payload.name ?? "");
    const parsed = categorySchema.safeParse({ ...payload, slug: originalSlug ?? slugify(name) });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const c = parsed.data;
    let image: string | null | undefined;
    if (typeof payload.image === "string" && payload.image.startsWith("data:")) image = await storeDataUrl(payload.image, IMAGE_MIMES, 900 * 1024);
    else if (payload.image === null) image = null;

    const seo = JSON.stringify(c.seo ?? {});
    if (originalSlug) {
      await db.query(`UPDATE categories SET name=$2, position=$3, spec_keys=$4, active=$5, seo=$6 ${image !== undefined ? ", image=$7" : ""} WHERE slug=$1`, [
        originalSlug, c.name, c.position, JSON.stringify(c.specKeys), c.active, seo, ...(image !== undefined ? [image] : []),
      ]);
    } else {
      const [dup] = await db.query(`SELECT 1 FROM categories WHERE slug = $1`, [c.slug]);
      if (dup) return { ok: false, error: "Une catégorie porte déjà ce nom." };
      await db.query(`INSERT INTO categories (slug, name, image, position, spec_keys, active, seo) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [
        c.slug, c.name, image ?? null, c.position, JSON.stringify(c.specKeys), c.active, seo,
      ]);
    }
    await audit("rayon.enregistre", c.name);
    revalidateTag("catalog");
    return { ok: true, id: c.slug };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

export async function deleteCategory(slug: string): Promise<ActionResult> {
  await requireManager();
  const db = await getDb();
  const [{ n }] = await db.query<{ n: number }>(`SELECT count(*) AS n FROM products WHERE category = $1`, [slug]);
  if (n > 0) return { ok: false, error: `Cette catégorie contient ${n} produit${n > 1 ? "s" : ""}. Déplacez-les ou supprimez-les d'abord.` };
  await db.query(`DELETE FROM categories WHERE slug = $1`, [slug]);
  await audit("rayon.supprime", slug);
  revalidateTag("catalog");
  return { ok: true };
}

/* ───────── Commandes ───────── */

export async function changeOrderStatus(id: number, status: string): Promise<ActionResult> {
  await requireAdmin();
  if (!ORDER_STATUSES.includes(status as OrderStatus)) return { ok: false, error: "Statut inconnu." };
  try {
    await setOrderStatus(await getDb(), id, status as OrderStatus);
    await audit("commande.statut", await orderRef(id), STATUS_LABELS[status as OrderStatus]);
    revalidateTag("catalog"); // une annulation remet du stock
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Changement impossible." };
  }
}

export async function bulkOrderStatus(ids: number[], status: string): Promise<ActionResult> {
  await requireAdmin();
  if (!ORDER_STATUSES.includes(status as OrderStatus)) return { ok: false, error: "Statut inconnu." };
  const db = await getDb();
  const errors: string[] = [];
  for (const id of ids.filter(Number.isInteger).slice(0, 200)) {
    try {
      await setOrderStatus(db, id, status as OrderStatus);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  await audit("commande.statut", `${ids.length} commande(s)`, `${STATUS_LABELS[status as OrderStatus]} (action groupée)`);
  revalidateTag("catalog");
  return errors.length ? { ok: false, error: `${errors.length} commande(s) non modifiée(s) : ${errors[0]}` } : { ok: true };
}

export async function saveOrderNote(id: number, note: string): Promise<ActionResult> {
  await requireAdmin();
  await updateOrderMeta((await getDb()).query, id, { adminNote: String(note ?? "") });
  await audit("commande.note", await orderRef(id), String(note ?? "").slice(0, 120));
  return { ok: true };
}

export async function setOrderPaid(id: number, paid: boolean): Promise<ActionResult> {
  await requireAdmin();
  await updateOrderMeta((await getDb()).query, id, { paid: !!paid });
  await audit("commande.encaissement", await orderRef(id), paid ? "encaissé" : "encaissement annulé");
  return { ok: true };
}

export async function returnOrder(id: number): Promise<ActionResult> {
  await requireAdmin();
  try {
    await recordReturn(await getDb(), id);
    await audit("commande.retour", await orderRef(id));
    revalidateTag("catalog");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Retour impossible." };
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
    await saveSetting("home", { ...current.home, messages: s.messages, scenes, faq: s.faq });
    await saveSetting("legal", s.legal);
    await audit("parametres");
    revalidateTag("store");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

/** Logo d'une marque : nouvelle image (data-URL) ou suppression (null). */
export async function saveBrandLogo(slug: string, dataUrl: string | null): Promise<ActionResult> {
  await requireManager();
  try {
    const logo = dataUrl ? await storeDataUrl(dataUrl, [...IMAGE_MIMES, "image/svg+xml"], 400 * 1024) : null;
    await (await getDb()).query(`UPDATE brands SET logo = $2 WHERE slug = $1`, [String(slug), logo]);
    await audit("marque.logo", String(slug), logo ? "nouveau logo" : "logo retiré");
    revalidateTag("catalog");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

/** Rayons de l'accueil : 6 au plus sur téléphone, 8 au plus sur ordinateur (dans l'ordre donné). */
export async function saveHomeCategories(mobile: string[], desktop: string[]): Promise<ActionResult> {
  await requireManager();
  try {
    const db = await getDb();
    const known = new Set((await db.query<{ slug: string }>(`SELECT slug FROM categories`)).map((r) => r.slug));
    const clean = (list: unknown, max: number) => [...new Set(Array.isArray(list) ? list.map(String) : [])].filter((s) => known.has(s)).slice(0, max);
    const choice = { mobile: clean(mobile, HOME_CATEGORIES_MAX.mobile), desktop: clean(desktop, HOME_CATEGORIES_MAX.desktop) };
    const current = await getStore();
    await saveSetting("home", { ...current.home, categories: choice });
    await audit("accueil.categories", `${choice.mobile.length} sur téléphone, ${choice.desktop.length} sur ordinateur`);
    revalidateTag("store");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

/** Nouvelle marque (nom obligatoire, logo facultatif en data-URL). */
export async function createBrand(name: string, dataUrl: string | null): Promise<ActionResult> {
  await requireManager();
  const clean = String(name ?? "").replace(/\s+/g, " ").trim();
  if (clean.length < 2 || clean.length > 60) return { ok: false, error: "Indiquez le nom de la marque (2 à 60 caractères)." };
  const slug = slugify(clean);
  if (!slug) return { ok: false, error: "Ce nom ne peut pas être utilisé : ajoutez au moins une lettre ou un chiffre." };
  try {
    const db = await getDb();
    const [exists] = await db.query<{ name: string }>(`SELECT name FROM brands WHERE slug = $1`, [slug]);
    if (exists) return { ok: false, error: `La marque « ${exists.name} » existe déjà.` };
    const logo = dataUrl ? await storeDataUrl(dataUrl, [...IMAGE_MIMES, "image/svg+xml"], 400 * 1024) : null;
    await db.query(`INSERT INTO brands (slug, name, logo) VALUES ($1, $2, $3)`, [slug, clean, logo]);
    await audit("marque.creee", clean, logo ? "avec logo" : "sans logo");
    revalidateTag("catalog");
    return { ok: true, id: slug };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

/* ───────── Clients ───────── */

/** Supprime le compte client (les commandes sont conservées, sans lien vers le compte) et clôt ses demandes. */
export async function deleteCustomerAccount(customerId: number): Promise<ActionResult> {
  await requireManager();
  const db = await getDb();
  const [c] = await db.query<{ phone: string; name: string }>(`SELECT phone, name FROM customers WHERE id = $1`, [customerId]);
  if (!c) return { ok: false, error: "Compte introuvable." };
  await db.query(`UPDATE deletion_requests SET status = 'traitee', closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE customer_id = $1 AND status = 'ouverte'`, [customerId]);
  await db.query(`DELETE FROM customers WHERE id = $1`, [customerId]);
  await audit("client.supprime", `${c.name} (${c.phone})`);
  return { ok: true };
}

export async function closeDeletionRequest(id: number): Promise<ActionResult> {
  await requireManager();
  const db = await getDb();
  const [r] = await db.query<{ phone: string }>(`UPDATE deletion_requests SET status = 'close', closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1 RETURNING phone`, [id]);
  await audit("client.demande", r?.phone ?? `#${id}`, "clôturée sans suppression");
  return { ok: true };
}

/* ───────── Messages ───────── */

export async function setMessageStatus(id: number, done: boolean): Promise<ActionResult> {
  const me = await requireAdmin();
  await (await getDb()).query(
    `UPDATE messages SET status = $2, handled_by = $3, handled_at = ${done ? "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')" : "NULL"} WHERE id = $1`,
    [id, done ? "traite" : "nouveau", done ? me.email : ""],
  );
  await audit("message.statut", `#${id}`, done ? "traité" : "rouvert");
  return { ok: true };
}
