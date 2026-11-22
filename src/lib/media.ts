/** Images du site : enregistrement des envois et inventaire de la médiathèque (où chaque photo est utilisée). */
import { randomBytes } from "node:crypto";
import { getDb, type Query } from "./db";
import { getStore, SETTINGS_KEYS, type Store } from "./store";

export const IMAGE_MIMES = ["image/webp", "image/jpeg", "image/png"];

/** Enregistre une image envoyée en data-URL et renvoie son adresse (/media/…). */
export async function storeDataUrl(dataUrl: string, allowed: string[], maxBytes: number): Promise<string> {
  const m = /^data:([a-z+/.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !allowed.includes(m[1])) throw new Error("Format d'image non accepté.");
  if (m[2].length * 0.75 > maxBytes) throw new Error(`Image trop lourde (maximum ${Math.round(maxBytes / 1024)} Ko).`);
  const id = randomBytes(12).toString("hex");
  await (await getDb()).query(`INSERT INTO media (id, mime, data) VALUES ($1,$2,$3)`, [id, m[1], m[2]]);
  return `/media/${id}`;
}

export const isStoredUrl = (u: string) => /^\/(media|catalog|brand)\/[\w./-]+$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u);

export type MediaUse = { type: "produit" | "rayon" | "marque" | "site" | "accueil" | "commande"; label: string; href?: string };
export type MediaItem = { url: string; uploaded: boolean; size: number | null; mime: string | null; createdAt: string | null; uses: MediaUse[] };

/** Inventaire complet : chaque image référencée par le site + chaque image envoyée, avec ses usages. */
export async function collectMedia(): Promise<MediaItem[]> {
  const db = await getDb();
  const [products, cats, brands, files, orders, versions, store] = await Promise.all([
    db.query<{ id: number; name: string; images: string[]; cutout: string | null }>(`SELECT id, name, images, extra->>'cutout' AS cutout FROM products ORDER BY name`),
    db.query<{ slug: string; name: string; image: string | null }>(`SELECT slug, name, image FROM categories WHERE image IS NOT NULL`),
    db.query<{ slug: string; name: string; logo: string | null }>(`SELECT slug, name, logo FROM brands WHERE logo IS NOT NULL`),
    db.query<{ id: string; mime: string; len: number; created_at: string | Date }>(`SELECT id, mime, length(data)::int AS len, created_at FROM media ORDER BY created_at DESC`),
    db.query<{ image: string; n: number }>(`SELECT image, count(*)::int AS n FROM order_items WHERE image LIKE '/media/%' GROUP BY image`),
    db.query<{ status: string; image: string }>(`SELECT status, data->'banner'->>'image' AS image FROM home_versions WHERE status IN ('draft','published') AND coalesce(data->'banner'->>'image','') <> '' ORDER BY id DESC`),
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
  for (const f of files) Object.assign(item(`/media/${f.id}`), { size: Math.round(f.len * 0.75), mime: f.mime, createdAt: new Date(f.created_at).toISOString() });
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

/** Remplace une image partout où elle est utilisée (produits, rayons, marques, réglages, accueil). Les commandes passées gardent leur photo. */
/** `store` est lu AVANT la transaction (une lecture hors transaction pendant celle-ci bloquerait la base embarquée). */
export async function replaceEverywhere(q: Query, from: string, to: string, store: Store) {
  const json = (s: string) => JSON.stringify(s);
  let n = 0;
  n += (await q(`UPDATE products SET images = (SELECT jsonb_agg(CASE WHEN e = to_jsonb($1::text) THEN to_jsonb($2::text) ELSE e END) FROM jsonb_array_elements(images) e), updated_at = now() WHERE images @> jsonb_build_array($1::text) RETURNING id`, [from, to])).length;
  n += (await q(`UPDATE products SET extra = jsonb_set(extra, '{cutout}', to_jsonb($2::text)), updated_at = now() WHERE extra->>'cutout' = $1 RETURNING id`, [from, to])).length;
  n += (await q(`UPDATE categories SET image = $2 WHERE image = $1 RETURNING slug`, [from, to])).length;
  n += (await q(`UPDATE brands SET logo = $2 WHERE logo = $1 RETURNING slug`, [from, to])).length;
  // Réglages (y compris les valeurs de départ jamais modifiées) : remplacement de la valeur JSON exacte, guillemets compris
  for (const key of SETTINGS_KEYS) {
    const text = JSON.stringify(store[key]);
    if (!text.includes(json(from))) continue;
    await q(`INSERT INTO settings (key, value) VALUES ($1, $2::text::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [key, text.replaceAll(json(from), json(to))]);
    n++;
  }
  n += (await q(`UPDATE home_versions SET data = replace(data::text, $1, $2)::jsonb WHERE strpos(data::text, $1) > 0 RETURNING id`, [json(from), json(to)])).length;
  return n;
}
