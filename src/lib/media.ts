/** Images du site : enregistrement des envois et inventaire de la médiathèque (où chaque photo est utilisée). */
import { randomBytes } from "node:crypto";
import { getDb, type Db, type Statement } from "./db";
import { putBlob } from "./media-store";
import { getStore, SETTINGS_KEYS, type Store } from "./store";

export const IMAGE_MIMES = ["image/webp", "image/jpeg", "image/png"];

const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

/** Enregistre une image envoyée en data-URL (fichier dans R2) et renvoie son adresse (/media/…). */
export async function storeDataUrl(dataUrl: string, allowed: string[], maxBytes: number): Promise<string> {
  const m = /^data:([a-z+/.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !allowed.includes(m[1])) throw new Error("Format d'image non accepté.");
  if (m[2].length * 0.75 > maxBytes) throw new Error(`Image trop lourde (maximum ${Math.round(maxBytes / 1024)} Ko).`);
  const id = randomBytes(12).toString("hex");
  const bytes = new Uint8Array(Buffer.from(m[2], "base64"));
  await putBlob(id, bytes, m[1]);
  await (await getDb()).query(`INSERT INTO media (id, mime, size) VALUES ($1,$2,$3)`, [id, m[1], bytes.length]);
  return `/media/${id}`;
}

export const isStoredUrl = (u: string) => /^\/(media|catalog|brand)\/[\w./-]+$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u);

export type MediaUse = { type: "produit" | "rayon" | "marque" | "site" | "accueil" | "commande"; label: string; href?: string };
export type MediaItem = { url: string; uploaded: boolean; size: number | null; mime: string | null; createdAt: string | null; uses: MediaUse[] };

/** Inventaire complet : chaque image référencée par le site + chaque image envoyée, avec ses usages. */
export async function collectMedia(): Promise<MediaItem[]> {
  const db = await getDb();
  const [products, cats, brands, files, orders, versions, store] = await Promise.all([
    db.query<{ id: number; name: string; images: string[]; cutout: string | null }>(`SELECT id, name, images, json_extract(extra, '$.cutout') AS cutout FROM products ORDER BY name`),
    db.query<{ slug: string; name: string; image: string | null }>(`SELECT slug, name, image FROM categories WHERE image IS NOT NULL`),
    db.query<{ slug: string; name: string; logo: string | null }>(`SELECT slug, name, logo FROM brands WHERE logo IS NOT NULL`),
    db.query<{ id: string; mime: string; size: number; created_at: string }>(`SELECT id, mime, size, created_at FROM media ORDER BY created_at DESC`),
    db.query<{ image: string; n: number }>(`SELECT image, count(*) AS n FROM order_items WHERE image LIKE '/media/%' GROUP BY image`),
    db.query<{ status: string; image: string }>(
      `SELECT status, json_extract(data, '$.banner.image') AS image FROM home_versions WHERE status IN ('draft','published') AND coalesce(json_extract(data, '$.banner.image'), '') <> '' ORDER BY id DESC`,
    ),
    getStore(),
  ]);
  const map = new Map<string, MediaItem>();
  const item = (url: string) => {
    let it = map.get(url);
    if (!it) map.set(url, (it = { url, uploaded: url.startsWith("/media/"), size: null, mime: null, createdAt: null, uses: [] }));
    return it;
  };
  const addUse = (url: string | null | undefined, u: MediaUse) => {
    if (!url || url.startsWith("data:")) return;
    const it = item(url);
    if (!it.uses.some((x) => x.label === u.label && x.type === u.type)) it.uses.push(u);
  };
  for (const f of files) Object.assign(item(`/media/${f.id}`), { size: f.size, mime: f.mime, createdAt: new Date(f.created_at).toISOString() });
  for (const p of products) {
    (Array.isArray(p.images) ? p.images : []).forEach((img, i) => addUse(img, { type: "produit", label: i === 0 ? p.name : `${p.name} (photo ${i + 1})`, href: `/admin/produits/${p.id}` }));
    addUse(p.cutout, { type: "produit", label: `${p.name} (détourée)`, href: `/admin/produits/${p.id}` });
  }
  for (const c of cats) addUse(c.image, { type: "rayon", label: `Rayon ${c.name}`, href: "/admin/categories" });
  for (const b of brands) addUse(b.logo, { type: "marque", label: `Logo ${b.name}`, href: "/admin/marques" });
  addUse(store.identity.logoLight, { type: "site", label: "Logo du site", href: "/admin/parametres" });
  addUse(store.identity.logoDark, { type: "site", label: "Logo (fond sombre)", href: "/admin/parametres" });
  const SCENES: Record<string, string> = { hero: "Bannière d'accueil (Paramètres)", nouveautes: "Fond Nouveautés", contact: "Fond Contact", store: "Photo du magasin" };
  for (const [k, v] of Object.entries(store.home.scenes ?? {})) addUse(v, { type: "accueil", label: SCENES[k] ?? `Fond ${k}`, href: "/admin/parametres" });
  let livePicked = false;
  for (const v of versions) {
    if (v.status === "draft") addUse(v.image, { type: "accueil", label: "Bannière (brouillon du Studio)", href: "/admin/accueil" });
    else if (!livePicked) {
      livePicked = true;
      addUse(v.image, { type: "accueil", label: "Bannière d'accueil (en ligne)", href: "/admin/accueil" });
    } else addUse(v.image, { type: "accueil", label: "Ancienne version de l'accueil", href: "/admin/accueil" });
  }
  for (const o of orders) addUse(o.image, { type: "commande", label: `${o.n} commande${o.n > 1 ? "s" : ""} passée${o.n > 1 ? "s" : ""}` });
  return [...map.values()];
}

/**
 * Remplace une image partout où elle est utilisée (produits, rayons, marques, réglages, accueil).
 * Les commandes passées gardent leur photo. `store` est lu AVANT (hors lot).
 * Les remplacements sont calculés ici puis envoyés dans un seul lot atomique.
 */
export async function replaceEverywhere(db: Db, from: string, to: string, store: Store): Promise<number> {
  const statements: Statement[] = [];
  let n = 0;

  const products = await db.query<{ id: number; images: string[]; extra: { cutout?: string } | null }>(`SELECT id, images, extra FROM products`);
  for (const p of products) {
    const imgs = Array.isArray(p.images) ? p.images : [];
    if (imgs.includes(from)) {
      statements.push({ text: `UPDATE products SET images = $2, updated_at = ${NOW} WHERE id = $1`, params: [p.id, imgs.map((x) => (x === from ? to : x))] });
      n++;
    }
    if (p.extra?.cutout === from) {
      statements.push({ text: `UPDATE products SET extra = $2, updated_at = ${NOW} WHERE id = $1`, params: [p.id, { ...p.extra, cutout: to }] });
      n++;
    }
  }
  for (const c of await db.query<{ slug: string }>(`SELECT slug FROM categories WHERE image = $1`, [from])) {
    statements.push({ text: `UPDATE categories SET image = $2 WHERE slug = $1`, params: [c.slug, to] });
    n++;
  }
  for (const b of await db.query<{ slug: string }>(`SELECT slug FROM brands WHERE logo = $1`, [from])) {
    statements.push({ text: `UPDATE brands SET logo = $2 WHERE slug = $1`, params: [b.slug, to] });
    n++;
  }

  // Réglages (y compris les valeurs de départ jamais modifiées) : remplacement de la valeur JSON exacte, guillemets compris
  const json = (s: string) => JSON.stringify(s);
  for (const key of SETTINGS_KEYS) {
    const text = JSON.stringify(store[key]) ?? "";
    if (!text.includes(json(from))) continue;
    // La valeur est déjà en JSON (texte) : on l'envoie telle quelle
    statements.push({
      text: `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, ${NOW}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = ${NOW}`,
      params: [key, text.replaceAll(json(from), json(to))],
    });
    n++;
  }

  const versions = await db.query<{ id: number; data: unknown }>(`SELECT id, data FROM home_versions`);
  for (const v of versions) {
    const text = JSON.stringify(v.data);
    if (!text.includes(json(from))) continue;
    statements.push({ text: `UPDATE home_versions SET data = $2 WHERE id = $1`, params: [v.id, JSON.parse(text.replaceAll(json(from), json(to)))] });
    n++;
  }

  if (statements.length) await db.batch(statements);
  return n;
}
