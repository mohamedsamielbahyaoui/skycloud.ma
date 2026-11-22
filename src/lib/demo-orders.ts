/**
 * Commandes de démonstration : remplissent le tableau de bord et les statistiques d'une boutique de démo.
 * Toutes sont marquées « démo » (is_demo) et repérées par leur request_id « demo-seed-… » pour être supprimées
 * proprement. Elles ne touchent ni au stock, ni aux produits, ni aux comptes clients.
 */
import { randomBytes } from "node:crypto";
import type { ShippingZone } from "@config/store.config";
import type { Db, Query } from "./db";

export const DEMO_SEED_PREFIX = "demo-seed-";

const FIRST = ["Youssef", "Salma", "Omar", "Imane", "Hamza", "Khadija", "Mehdi", "Sara", "Anas", "Meryem", "Ayoub", "Houda", "Karim", "Nadia", "Amine", "Fatima Zahra", "Reda", "Ghita", "Zakaria", "Hajar", "Othmane", "Loubna", "Bilal", "Asmae", "Ilyas", "Nisrine", "Soufiane", "Rania", "Adil", "Kenza"];
const LAST = ["El Amrani", "Benali", "Alaoui", "Bennani", "Tazi", "El Idrissi", "Chraibi", "Berrada", "Ouazzani", "El Fassi", "Lahlou", "Kettani", "Bouzid", "Amrani", "Sefrioui", "Naciri", "Zouaoui", "El Mansouri", "Haddad", "Rami"];
/** Villes de la zone locale (Rabat, Salé, Témara) puis du reste du Maroc. */
const LOCAL = ["Rabat", "Salé", "Témara", "Sala Al Jadida"];
const OTHERS = ["Casablanca", "Kénitra", "Fès", "Meknès", "Marrakech", "Tanger", "Agadir", "Oujda", "Tétouan", "El Jadida", "Mohammédia", "Khémisset"];
const STREETS = ["Av. Mohammed V", "Bd Hassan II", "Rue Ibn Sina", "Av. des FAR", "Hay Riad, rue 12", "Quartier Agdal, rue Oued Fès", "Bd Zerktouni", "Lotissement Al Wifaq, n° 45"];

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** Choix pondéré : [valeur, poids][] */
function weighted<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [v, w] of items) if ((r -= w) <= 0) return v;
  return items[items.length - 1][0];
}
/** Popularité stable d'un produit (même résultat d'un lancement à l'autre). */
function popularity(slug: string) {
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 0.25 + (h % 100) / 25; // 0,25 à 4,2
}
/** Heure locale de commande : creux la nuit, pics à midi et le soir. */
const HOUR_WEIGHTS = [1, 0.5, 0.3, 0.2, 0.2, 0.3, 0.6, 1.2, 2, 2.6, 3, 3.4, 4, 4.2, 3.6, 3, 3.1, 3.6, 4.4, 5.2, 5.8, 5.4, 4, 2.2];

type Product = { id: number; slug: string; name: string; image: string | null; cents: number; weight: number };

export async function countDemoSeed(q: Query) {
  const [{ n }] = await q<{ n: number }>(`SELECT count(*)::int AS n FROM orders WHERE request_id LIKE '${DEMO_SEED_PREFIX}%'`);
  return n;
}

export async function clearDemoSeed(db: Db) {
  return db.tx(async (q) => {
    const rows = await q<{ id: number }>(`DELETE FROM orders WHERE is_demo AND request_id LIKE '${DEMO_SEED_PREFIX}%' RETURNING id`);
    return rows.length;
  });
}

/**
 * Crée `count` commandes réparties sur les `days` derniers jours, avec une activité qui progresse,
 * plus de commandes le week-end et le soir, et des statuts cohérents avec l'âge de la commande.
 */
export async function seedDemoOrders(db: Db, zones: ShippingZone[], opts: { count?: number; days?: number } = {}) {
  const count = Math.max(1, Math.min(opts.count ?? 420, 600));
  const days = Math.max(7, Math.min(opts.days ?? 240, 365));
  const rows = await db.query<{ id: number; slug: string; name: string; images: unknown; price_cents: number; promo_cents: number | null }>(
    `SELECT id, slug, name, images, price_cents, promo_cents FROM products WHERE active AND price_cents > 0`,
  );
  if (!rows.length) throw new Error("Aucun produit en ligne : impossible de créer des commandes de démonstration.");
  const products: Product[] = rows.map((r) => {
    const imgs = (typeof r.images === "string" ? JSON.parse(r.images) : r.images) as string[];
    return { id: r.id, slug: r.slug, name: r.name, image: imgs?.[0] ?? null, cents: r.promo_cents ?? r.price_cents, weight: popularity(r.slug) };
  });
  const local = zones.find((z) => z.id === "local") ?? zones[0];
  const other = zones.find((z) => z.id !== local?.id) ?? local;
  if (!local) throw new Error("Aucune zone de livraison configurée.");

  // Jours : poids croissant vers aujourd'hui (+ week-end)
  const now = Date.now();
  const dayWeights: [number, number][] = Array.from({ length: days }, (_, ago) => {
    const d = new Date(now - ago * 86400000);
    const dow = d.getUTCDay(); // 0 = dimanche
    const weekend = dow === 0 || dow === 6 ? 1.35 : dow === 5 ? 1.15 : 1;
    return [ago, (0.7 + 0.6 * (1 - ago / days)) * weekend];
  });

  type Draft = {
    createdAt: Date; status: string; name: string; phone: string; city: string; address: string;
    zone: ShippingZone; items: { p: Product; qty: number }[]; paidAt: Date | null;
  };
  const drafts: Draft[] = [];
  for (let i = 0; i < count; i++) {
    const ago = weighted(dayWeights);
    const hour = weighted(HOUR_WEIGHTS.map((w, h) => [h, w] as [number, number]));
    // Heure du Maroc (UTC+1) → UTC
    const d = new Date(now - ago * 86400000);
    d.setUTCHours(hour - 1, Math.floor(Math.random() * 60), Math.floor(Math.random() * 60), 0);
    if (d.getTime() > now) d.setTime(now - Math.floor(Math.random() * 3600000));
    const isLocal = Math.random() < 0.46;
    const city = isLocal ? pick(LOCAL) : pick(OTHERS);
    const n = weighted<number>([[1, 70], [2, 24], [3, 6]]);
    const chosen = new Map<number, { p: Product; qty: number }>();
    while (chosen.size < Math.min(n, products.length)) {
      const p = weighted(products.map((x) => [x, x.weight] as [Product, number]));
      if (!chosen.has(p.id)) chosen.set(p.id, { p, qty: Math.random() < 0.85 ? 1 : 2 });
    }
    const age = (now - d.getTime()) / 86400000;
    const status =
      age > 10
        ? weighted([["livree", 80], ["annulee", 14], ["expediee", 6]])
        : age > 3
          ? weighted([["livree", 38], ["expediee", 32], ["confirmee", 14], ["annulee", 16]])
          : weighted([["nouvelle", 45], ["confirmee", 32], ["expediee", 12], ["annulee", 11]]);
    const paidAt = status === "livree" && Math.random() < (age > 10 ? 0.92 : 0.6) ? new Date(Math.min(now, d.getTime() + (2 + Math.random() * 3) * 86400000)) : null;
    drafts.push({
      createdAt: d,
      status,
      name: `${pick(FIRST)} ${pick(LAST)}`,
      // Numéros fictifs (06 00 …) : jamais de vrai client
      phone: `0600${String(Math.floor(Math.random() * 1e6)).padStart(6, "0")}`,
      city,
      address: pick(STREETS),
      zone: isLocal ? local : other,
      items: [...chosen.values()],
      paidAt,
    });
  }
  drafts.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  return db.tx(async (q) => {
    // Une seule requête pour les commandes, une pour les articles (rapide même avec une base distante)
    const params: unknown[] = [];
    const values = drafts.map((o) => {
      const sub = o.items.reduce((s, it) => s + it.p.cents * it.qty, 0);
      const ship = Math.round(o.zone.fee * 100);
      const updated = o.paidAt ?? new Date(Math.min(now, o.createdAt.getTime() + (o.status === "nouvelle" ? 0 : 6 * 3600000)));
      const row = [randomBytes(18).toString("base64url"), o.status, o.name, o.phone, o.city, o.address, o.zone.id, o.zone.name, sub, ship, sub + ship, `${DEMO_SEED_PREFIX}${randomBytes(9).toString("hex")}`, o.createdAt.toISOString(), updated.toISOString(), o.paidAt?.toISOString() ?? null];
      const base = params.length;
      params.push(...row);
      return `(${row.map((_, k) => `$${base + k + 1}`).join(",")}, true)`;
    });
    const inserted = await q<{ id: number; request_id: string }>(
      `INSERT INTO orders (public_token, status, customer_name, phone, city, address, zone_id, zone_name, subtotal_cents, shipping_cents, total_cents,
                           request_id, created_at, updated_at, paid_at, is_demo)
       VALUES ${values.join(",")} RETURNING id, request_id`,
      params,
    );
    const idOf = new Map(inserted.map((r) => [r.request_id, r.id]));
    const itemParams: unknown[] = [];
    const itemValues: string[] = [];
    drafts.forEach((o, i) => {
      const id = idOf.get(params[i * 15 + 11] as string);
      for (const it of o.items) {
        const row = [id, it.p.id, it.p.slug, it.p.name, it.p.image, it.p.cents, it.qty];
        const base = itemParams.length;
        itemParams.push(...row);
        itemValues.push(`(${row.map((_, k) => `$${base + k + 1}`).join(",")})`);
      }
    });
    await q(`INSERT INTO order_items (order_id, product_id, slug, name, image, unit_price_cents, qty) VALUES ${itemValues.join(",")}`, itemParams);
    await q(
      `UPDATE orders SET number = 'C' || to_char(created_at, 'YYMM') || '-' || lpad(id::text, 5, '0')
       WHERE number IS NULL AND request_id LIKE '${DEMO_SEED_PREFIX}%'`,
    );
    return inserted.length;
  });
}

/* ───────── Instantané : exporter / recharger les commandes générées (fichier data/demo/commandes-fictives.json) ───────── */

export type DemoOrderSnapshot = {
  number: string;
  status: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  zoneId: string;
  zoneName: string;
  subtotal: number;
  shipping: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  items: { slug: string; name: string; image: string | null; unitPrice: number; qty: number }[];
};

/** Commandes générées uniquement (jamais celles des visiteurs), avec leurs articles. */
export async function exportDemoSeed(q: Query): Promise<DemoOrderSnapshot[]> {
  const orders = await q<{ id: number; number: string; status: string; customer_name: string; phone: string; city: string; address: string; zone_id: string; zone_name: string; subtotal_cents: number; shipping_cents: number; total_cents: number; created_at: Date | string; updated_at: Date | string; paid_at: Date | string | null }>(
    `SELECT id, number, status, customer_name, phone, city, address, zone_id, zone_name, subtotal_cents, shipping_cents, total_cents, created_at, updated_at, paid_at
     FROM orders WHERE is_demo AND request_id LIKE '${DEMO_SEED_PREFIX}%' ORDER BY created_at`,
  );
  const items = await q<{ order_id: number; slug: string; name: string; image: string | null; unit_price_cents: number; qty: number }>(
    `SELECT i.order_id, i.slug, i.name, i.image, i.unit_price_cents, i.qty FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE o.is_demo AND o.request_id LIKE '${DEMO_SEED_PREFIX}%' ORDER BY i.id`,
  );
  const iso = (v: Date | string) => new Date(v).toISOString();
  return orders.map((o) => ({
    number: o.number,
    status: o.status,
    customerName: o.customer_name,
    phone: o.phone,
    city: o.city,
    address: o.address,
    zoneId: o.zone_id,
    zoneName: o.zone_name,
    subtotal: o.subtotal_cents / 100,
    shipping: o.shipping_cents / 100,
    total: o.total_cents / 100,
    createdAt: iso(o.created_at),
    updatedAt: iso(o.updated_at),
    paidAt: o.paid_at ? iso(o.paid_at) : null,
    items: items.filter((i) => i.order_id === o.id).map((i) => ({ slug: i.slug, name: i.name, image: i.image, unitPrice: i.unit_price_cents / 100, qty: i.qty })),
  }));
}

/**
 * Recharge un instantané (mêmes dates, statuts, clients et articles). Les produits sont retrouvés par leur slug ;
 * le stock n'est pas modifié. `replace` retire d'abord les commandes générées déjà présentes.
 */
export async function importDemoSeed(db: Db, orders: DemoOrderSnapshot[], opts: { replace?: boolean } = {}) {
  if (!orders.length) return 0;
  if (opts.replace) await clearDemoSeed(db);
  return db.tx(async (q) => {
    const ids = new Map((await q<{ id: number; slug: string }>(`SELECT id, slug FROM products`)).map((p) => [p.slug, p.id]));
    const cents = (v: number) => Math.round(v * 100);
    let n = 0;
    // Par paquets de 100 commandes : une requête pour les commandes, une pour leurs articles
    for (let start = 0; start < orders.length; start += 100) {
      const chunk = orders.slice(start, start + 100);
      const params: unknown[] = [];
      const keys = chunk.map(() => `${DEMO_SEED_PREFIX}${randomBytes(9).toString("hex")}`);
      const values = chunk.map((o, k) => {
        const row = [randomBytes(18).toString("base64url"), o.status, o.customerName, o.phone, o.city, o.address, o.zoneId, o.zoneName, cents(o.subtotal), cents(o.shipping), cents(o.total), keys[k], o.createdAt, o.updatedAt, o.paidAt];
        const base = params.length;
        params.push(...row);
        return `(${row.map((_, j) => `$${base + j + 1}`).join(",")}, true)`;
      });
      const inserted = await q<{ id: number; request_id: string }>(
        `INSERT INTO orders (public_token, status, customer_name, phone, city, address, zone_id, zone_name, subtotal_cents, shipping_cents, total_cents,
                             request_id, created_at, updated_at, paid_at, is_demo)
         VALUES ${values.join(",")} RETURNING id, request_id`,
        params,
      );
      const idOf = new Map(inserted.map((r) => [r.request_id, r.id]));
      const itemParams: unknown[] = [];
      const itemValues: string[] = [];
      chunk.forEach((o, k) => {
        for (const it of o.items) {
          const row = [idOf.get(keys[k]), ids.get(it.slug) ?? null, it.slug, it.name, it.image, cents(it.unitPrice), it.qty];
          const base = itemParams.length;
          itemParams.push(...row);
          itemValues.push(`(${row.map((_, j) => `$${base + j + 1}`).join(",")})`);
        }
      });
      if (itemValues.length) await q(`INSERT INTO order_items (order_id, product_id, slug, name, image, unit_price_cents, qty) VALUES ${itemValues.join(",")}`, itemParams);
      n += inserted.length;
    }
    await q(
      `UPDATE orders SET number = 'C' || to_char(created_at, 'YYMM') || '-' || lpad(id::text, 5, '0')
       WHERE number IS NULL AND request_id LIKE '${DEMO_SEED_PREFIX}%'`,
    );
    return n;
  });
}
