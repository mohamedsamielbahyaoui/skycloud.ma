/**
 * Commandes. Règles :
 *  - les prix viennent TOUJOURS de la base, jamais du navigateur ;
 *  - le stock est décrémenté dans le même lot atomique que la commande (pas de survente) :
 *    la contrainte CHECK (stock >= 0) fait échouer tout le lot si le stock ne suffit pas ;
 *  - une commande annulée remet les articles en stock.
 */
import { computeDiscount, findPromo } from "./promo";
import { stockLogStatement } from "./stock";
import { promoActive } from "./catalog-types";
import { randomBytes } from "node:crypto";
import type { ShippingZone } from "@config/store.config";
import { fromCents, toCents, type Db, type Query, type Statement } from "./db";
import { shippingFee } from "./shipping";
import type { CheckoutInput } from "./validation";

import type { OrderStatus } from "./order-status";

export * from "./order-status";

export type OrderItem = {
  slug: string;
  name: string;
  image: string | null;
  unitPrice: number;
  qty: number;
};
export type Order = {
  id: number;
  number: string;
  publicToken: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  email: string; // facultatif
  customerId: number | null; // commande rattachée à un compte
  city: string;
  address: string;
  note: string;
  zoneName: string;
  subtotal: number;
  shipping: number;
  total: number;
  createdAt: string;
  items: OrderItem[];
  discount: number; // réduction du code promo (DH)
  promoCode: string | null;
  adminNote: string; // note interne (jamais montrée au client)
  paidAt: string | null; // argent récupéré (livreur ou retrait)
  returnedAt: string | null; // retour enregistré, articles remis en stock
};

export class OrderError extends Error {
  constructor(
    message: string,
    public code: "empty" | "zone" | "unavailable" | "stock" | "promo",
    public slug?: string,
  ) {
    super(message);
  }
}

/** Erreur renvoyée par la base quand une contrainte échoue (D1 et SQLite locaux). */
const isConstraint = (e: unknown, word: string) => e instanceof Error && e.message.includes(word);

type Ctx = { zones: ShippingZone[]; storePickup?: boolean; customerId?: number | null };
/** Données d'une commande déjà validées (voir checkoutSchema). */
export type OrderInput = Omit<CheckoutInput, "acceptCgv" | "mode"> & { mode?: CheckoutInput["mode"] };

const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

export async function createOrder(db: Db, input: OrderInput, ctx: Ctx): Promise<Order> {
  const pickup = input.mode === "retrait";
  if (pickup && !ctx.storePickup) throw new OrderError("Le retrait en magasin n'est pas proposé.", "zone");
  const zone: ShippingZone | undefined = pickup ? { id: "retrait", name: "Retrait en magasin", fee: 0, freeAbove: null, delay: "" } : ctx.zones.find((z) => z.id === input.zoneId);
  if (!zone) throw new OrderError("Zone de livraison inconnue.", "zone");

  // Fusionne les doublons éventuels du panier
  const wanted = new Map<string, number>();
  for (const it of input.items) wanted.set(it.slug, Math.min(99, (wanted.get(it.slug) ?? 0) + it.qty));
  if (!wanted.size) throw new OrderError("Votre panier est vide.", "empty");

  // Même demande reçue deux fois (double clic, réseau instable) : on renvoie la commande déjà créée
  const existing = async () => {
    if (!input.requestId) return null;
    const [o] = await db.query<{ public_token: string }>(`SELECT public_token FROM orders WHERE request_id = $1`, [input.requestId]);
    return o ? getOrder(db.query, "token", o.public_token) : null;
  };
  const already = await existing();
  if (already) return already;

  // 1. Lecture et calcul (prix, stock, réduction) : rien n'est écrit à cette étape
  const slugs = [...wanted.keys()];
  const products = await db.query<{
    id: number;
    slug: string;
    name: string;
    images: string[];
    price_cents: number;
    promo_cents: number | null;
    extra: { promoStart?: string; promoEnd?: string } | null;
    category: string;
    stock: number;
    active: boolean;
  }>(`SELECT id, slug, name, images, price_cents, promo_cents, extra, category, stock, active FROM products WHERE slug IN (${slugs.map((_, i) => `$${i + 1}`).join(",")})`, slugs);
  const bySlug = new Map(products.map((p) => [p.slug, p]));

  const lines: { productId: number; slug: string; name: string; image: string | null; cents: number; qty: number; category: string }[] = [];
  for (const [slug, qty] of wanted) {
    const p = bySlug.get(slug);
    if (!p || !p.active) throw new OrderError("Un produit de votre panier n'est plus disponible.", "unavailable", slug);
    if (p.stock < qty)
      throw new OrderError(
        p.stock > 0 ? `Stock insuffisant pour « ${p.name} » : il en reste ${p.stock}.` : `« ${p.name} » est en rupture de stock.`,
        "stock",
        slug,
      );
    const cents = p.promo_cents != null && p.promo_cents < p.price_cents && promoActive(p.extra ?? {}) ? p.promo_cents : p.price_cents;
    if (cents <= 0) throw new OrderError(`« ${p.name} » est vendu sur demande : contactez-nous pour connaître son prix.`, "unavailable", slug);
    lines.push({ productId: p.id, slug, name: p.name, image: p.images?.[0] ?? null, cents, qty, category: p.category });
  }

  const subtotalCents = lines.reduce((a, l) => a + l.cents * l.qty, 0);
  const shippingCents = toCents(shippingFee(zone, fromCents(subtotalCents)));

  // Code de réduction : revérifié ici, puis compté dans le même lot que la commande
  let discountCents = 0;
  let promoCode: string | null = null;
  if (input.promoCode) {
    const promo = await findPromo(db.query, input.promoCode);
    if (!promo) throw new OrderError("Ce code de réduction n'existe pas.", "promo");
    const d = computeDiscount(promo, lines, shippingCents);
    if (!d.ok) throw new OrderError(d.error, "promo");
    discountCents = Math.min(d.cents, subtotalCents + shippingCents);
    promoCode = promo.code;
  }

  // 2. Écriture : un seul lot atomique (tout ou rien)
  const token = randomBytes(18).toString("base64url");
  const statements: Statement[] = [];
  for (const l of lines) {
    // CHECK (stock >= 0) : si le stock a bougé entre-temps, le lot entier est annulé
    statements.push({ text: `UPDATE products SET stock = stock - $2, updated_at = ${NOW} WHERE id = $1`, params: [l.productId, l.qty] });
  }
  if (promoCode) {
    statements.push({
      text: `UPDATE promo_codes SET used = used + 1 WHERE code = $1 AND active AND (max_uses IS NULL OR used < max_uses)`,
      params: [promoCode],
    });
  }
  statements.push({
    text: `INSERT INTO orders (public_token, customer_name, phone, city, address, note, zone_id, zone_name,
                           subtotal_cents, shipping_cents, total_cents, request_id, customer_id, discount_cents, promo_code, email)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
    params: [
      token,
      input.name,
      input.phone,
      pickup ? "" : input.city,
      pickup ? "Retrait en magasin" : input.address,
      input.note ?? "",
      zone.id,
      zone.name,
      subtotalCents,
      shippingCents,
      subtotalCents + shippingCents - discountCents,
      input.requestId ?? null,
      ctx.customerId ?? null,
      discountCents,
      promoCode,
      input.email ?? "",
    ],
  });
  statements.push({
    text: `UPDATE orders SET number = 'C' || substr(strftime('%Y', created_at), 3, 2) || strftime('%m', created_at) || '-' || printf('%05d', id) WHERE public_token = $1`,
    params: [token],
  });
  for (const l of lines) {
    statements.push({
      text: `INSERT INTO order_items (order_id, product_id, slug, name, image, unit_price_cents, qty) VALUES ((SELECT id FROM orders WHERE public_token = $1),$2,$3,$4,$5,$6,$7)`,
      params: [token, l.productId, l.slug, l.name, l.image, l.cents, l.qty],
    });
    statements.push(stockLogStatement(l.productId, -l.qty, "vente", { orderToken: token }));
  }

  try {
    await db.batch(statements);
  } catch (e) {
    if (isConstraint(e, "UNIQUE")) {
      const dup = await existing();
      if (dup) return dup;
    }
    if (isConstraint(e, "CHECK")) throw new OrderError("Stock insuffisant : un article de votre panier vient d'être vendu. Actualisez le panier.", "stock");
    throw e;
  }
  return (await getOrder(db.query, "token", token))!;
}

type OrderRow = {
  id: number;
  number: string;
  public_token: string;
  status: OrderStatus;
  customer_name: string;
  phone: string;
  email: string | null;
  customer_id: number | null;
  city: string;
  address: string;
  note: string;
  zone_name: string;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  created_at: Date | string;
  admin_note: string | null;
  discount_cents: number | null;
  promo_code: string | null;
  paid_at: Date | string | null;
  returned_at: Date | string | null;
};

const mapOrder = (r: OrderRow, items: OrderItem[] = []): Order => ({
  id: r.id,
  number: r.number,
  publicToken: r.public_token,
  status: r.status,
  customerName: r.customer_name,
  phone: r.phone,
  email: r.email ?? "",
  customerId: r.customer_id ?? null,
  city: r.city,
  address: r.address,
  note: r.note,
  zoneName: r.zone_name,
  subtotal: fromCents(r.subtotal_cents),
  shipping: fromCents(r.shipping_cents),
  total: fromCents(r.total_cents),
  createdAt: new Date(r.created_at).toISOString(),
  items,
  discount: fromCents(r.discount_cents ?? 0),
  promoCode: r.promo_code,
  adminNote: r.admin_note ?? "",
  paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : null,
  returnedAt: r.returned_at ? new Date(r.returned_at).toISOString() : null,
});

export async function getOrder(q: Query, by: "id" | "token", value: number | string): Promise<Order | null> {
  const [row] = await q<OrderRow>(`SELECT * FROM orders WHERE ${by === "id" ? "id" : "public_token"} = $1`, [value]);
  if (!row) return null;
  const items = await q<{
    slug: string;
    name: string;
    image: string | null;
    unit_price_cents: number;
    qty: number;
  }>(`SELECT slug, name, image, unit_price_cents, qty FROM order_items WHERE order_id = $1 ORDER BY id`, [row.id]);
  return mapOrder(
    row,
    items.map((i) => ({
      slug: i.slug,
      name: i.name,
      image: i.image,
      unitPrice: fromCents(i.unit_price_cents),
      qty: i.qty,
    })),
  );
}

export async function listOrders(
  q: Query,
  opts: { status?: OrderStatus; search?: string; limit?: number; unpaid?: boolean } = {},
) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status) where.push(`status = $${params.push(opts.status)}`);
  // « À encaisser » : expédiées ou livrées, argent pas encore récupéré
  if (opts.unpaid) where.push(`status IN ('expediee','livree') AND paid_at IS NULL AND returned_at IS NULL`);
  if (opts.search?.trim()) {
    const i = params.push(`%${opts.search.trim()}%`);
    // LIKE est insensible à la casse pour les lettres ASCII (équivalent de ILIKE)
    where.push(`(number LIKE $${i} OR customer_name LIKE $${i} OR phone LIKE $${i} OR city LIKE $${i})`);
  }
  const rows = await q<OrderRow & { item_count: number }>(
    `SELECT o.*, (SELECT coalesce(sum(qty),0) FROM order_items WHERE order_id = o.id) AS item_count
     FROM orders o ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY o.created_at DESC, o.id DESC LIMIT ${Math.min(opts.limit ?? 200, 500)}`,
    params,
  );
  return rows.map((r) => ({ ...mapOrder(r), itemCount: Number(r.item_count) }));
}

/** Change le statut. Annuler remet le stock ; « dés-annuler » le reprend (si disponible). Un seul lot atomique. */
export async function setOrderStatus(db: Db, id: number, next: OrderStatus) {
  const [o] = await db.query<{ status: OrderStatus }>(`SELECT status FROM orders WHERE id = $1`, [id]);
  if (!o) throw new Error("Commande introuvable.");
  if (o.status === next) return;
  const items = await db.query<{ product_id: number | null; qty: number; name: string }>(`SELECT product_id, qty, name FROM order_items WHERE order_id = $1`, [id]);
  const statements: Statement[] = [];
  if (next === "annulee") {
    for (const it of items)
      if (it.product_id) {
        statements.push({ text: `UPDATE products SET stock = stock + $2 WHERE id = $1`, params: [it.product_id, it.qty] });
        statements.push(stockLogStatement(it.product_id, it.qty, "annulation", { orderId: id }));
      }
  } else if (o.status === "annulee") {
    for (const it of items) {
      if (!it.product_id) continue;
      statements.push({ text: `UPDATE products SET stock = stock - $2 WHERE id = $1`, params: [it.product_id, it.qty] });
      statements.push(stockLogStatement(it.product_id, -it.qty, "reactivation", { orderId: id }));
    }
  }
  statements.push({ text: `UPDATE orders SET status = $2, updated_at = ${NOW} WHERE id = $1`, params: [id, next] });
  try {
    await db.batch(statements);
  } catch (e) {
    if (isConstraint(e, "CHECK")) throw new Error("Stock insuffisant pour réactiver la commande.");
    throw e;
  }
}

/** Note interne, encaissement. */
export async function updateOrderMeta(q: Query, id: number, patch: { adminNote?: string; paid?: boolean }) {
  if (patch.adminNote !== undefined) await q(`UPDATE orders SET admin_note = $2, updated_at = ${NOW} WHERE id = $1`, [id, patch.adminNote.slice(0, 2000)]);
  if (patch.paid !== undefined) await q(`UPDATE orders SET paid_at = ${patch.paid ? NOW : "NULL"}, updated_at = ${NOW} WHERE id = $1`, [id]);
}

/** Retour d'une commande livrée : les articles reviennent en stock (une seule fois). Un seul lot atomique. */
export async function recordReturn(db: Db, id: number) {
  const [o] = await db.query<{ status: OrderStatus; returned_at: string | null }>(`SELECT status, returned_at FROM orders WHERE id = $1`, [id]);
  if (!o) throw new Error("Commande introuvable.");
  if (o.returned_at) throw new Error("Le retour de cette commande est déjà enregistré.");
  if (!["expediee", "livree"].includes(o.status)) throw new Error("Seule une commande expédiée ou livrée peut faire l'objet d'un retour.");
  const items = await db.query<{ product_id: number | null; qty: number }>(`SELECT product_id, qty FROM order_items WHERE order_id = $1`, [id]);
  const statements: Statement[] = [];
  for (const it of items)
    if (it.product_id) {
      statements.push({ text: `UPDATE products SET stock = stock + $2 WHERE id = $1`, params: [it.product_id, it.qty] });
      statements.push(stockLogStatement(it.product_id, it.qty, "retour", { orderId: id }));
    }
  statements.push({ text: `UPDATE orders SET returned_at = ${NOW}, paid_at = NULL, updated_at = ${NOW} WHERE id = $1`, params: [id] });
  await db.batch(statements);
}

export async function orderStats(q: Query) {
  const [s] = await q<{
    pending: number;
    today: number;
    month_cents: number;
    total: number;
  }>(
    `SELECT
       count(*) FILTER (WHERE status = 'nouvelle') AS pending,
       count(*) FILTER (WHERE created_at >= date('now')) AS today,
       coalesce(sum(total_cents) FILTER (WHERE status <> 'annulee' AND created_at >= date('now', 'start of month')), 0) AS month_cents,
       count(*) AS total
     FROM orders`,
  );
  return {
    pending: Number(s.pending),
    today: Number(s.today),
    monthRevenue: fromCents(Number(s.month_cents)),
    total: Number(s.total),
  };
}
