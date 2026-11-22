/**
 * Commandes. Règles :
 *  - les prix viennent TOUJOURS de la base, jamais du navigateur ;
 *  - le stock est décrémenté dans la même transaction (pas de survente) ;
 *  - une commande annulée remet les articles en stock.
 */
import { computeDiscount, findPromo } from "./promo";
import { logStock } from "./stock";
import { promoActive } from "./catalog-types";
import { randomBytes } from "node:crypto";
import type { ShippingZone } from "@config/store.config";
import { fromCents, toCents, type Db, type Query } from "./db";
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
  city: string;
  address: string;
  note: string;
  zoneName: string;
  subtotal: number;
  shipping: number;
  total: number;
  isDemo: boolean;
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

type Ctx = { zones: ShippingZone[]; demoMode: boolean; storePickup?: boolean; customerId?: number | null };
/** Données d'une commande déjà validées (voir checkoutSchema). */
export type OrderInput = Omit<CheckoutInput, "acceptCgv" | "mode"> & { mode?: CheckoutInput["mode"] };

export async function createOrder(
  db: Db,
  input: OrderInput,
  ctx: Ctx,
): Promise<Order> {
  const pickup = input.mode === "retrait";
  if (pickup && !ctx.storePickup) throw new OrderError("Le retrait en magasin n'est pas proposé.", "zone");
  const zone: ShippingZone | undefined = pickup ? { id: "retrait", name: "Retrait en magasin", fee: 0, freeAbove: null, delay: "" } : ctx.zones.find((z) => z.id === input.zoneId);
  if (!zone) throw new OrderError("Zone de livraison inconnue.", "zone");

  // Fusionne les doublons éventuels du panier
  const wanted = new Map<string, number>();
  for (const it of input.items)
    wanted.set(it.slug, Math.min(99, (wanted.get(it.slug) ?? 0) + it.qty));
  if (!wanted.size) throw new OrderError("Votre panier est vide.", "empty");

  // Même demande reçue deux fois (double clic, réseau instable) : on renvoie la commande déjà créée
  const existing = async () => {
    if (!input.requestId) return null;
    const [o] = await db.query<{ id: number }>(
      `SELECT id FROM orders WHERE request_id = $1`,
      [input.requestId],
    );
    return o ? getOrder(db.query, "id", o.id) : null;
  };
  const already = await existing();
  if (already) return already;

  let id: number;
  try {
    id = await runOrderTx();
  } catch (e) {
    const dup =
      (e as { code?: string }).code === "23505" ? await existing() : null;
    if (dup) return dup;
    throw e;
  }
  return (await getOrder(db.query, "id", id))!;

  function runOrderTx() {
    const z = zone!;
    return db.tx(async (q) => {
      const lines: {
        productId: number;
        slug: string;
        name: string;
        image: string | null;
        cents: number;
        qty: number;
        category: string;
      }[] = [];
      for (const [slug, qty] of wanted) {
        // Décrément atomique : n'aboutit que si le stock suffit
        const rows = await q<{
          id: number;
          name: string;
          images: string[];
          price_cents: number;
          promo_cents: number | null;
          extra: { promoStart?: string; promoEnd?: string } | null;
          category: string;
        }>(
          `UPDATE products SET stock = stock - $2, updated_at = now()
         WHERE slug = $1 AND active AND stock >= $2
         RETURNING id, name, images, price_cents, promo_cents, extra, category`,
          [slug, qty],
        );
        if (!rows.length) {
          const [p] = await q<{ name: string; stock: number; active: boolean }>(
            `SELECT name, stock, active FROM products WHERE slug = $1`,
            [slug],
          );
          if (!p || !p.active)
            throw new OrderError(
              "Un produit de votre panier n'est plus disponible.",
              "unavailable",
              slug,
            );
          throw new OrderError(
            p.stock > 0
              ? `Stock insuffisant pour « ${p.name} » : il en reste ${p.stock}.`
              : `« ${p.name} » est en rupture de stock.`,
            "stock",
            slug,
          );
        }
        const r = rows[0];
        const cents =
          r.promo_cents != null && r.promo_cents < r.price_cents && promoActive(r.extra ?? {})
            ? r.promo_cents
            : r.price_cents;
        if (cents <= 0)
          throw new OrderError(`« ${r.name} » est vendu sur demande : contactez-nous pour connaître son prix.`, "unavailable", slug);
        lines.push({
          productId: r.id,
          slug,
          name: r.name,
          image: r.images?.[0] ?? null,
          cents,
          qty,
          category: r.category,
        });
      }

      const subtotalCents = lines.reduce((a, l) => a + l.cents * l.qty, 0);
      const shippingCents = toCents(
        shippingFee(z, fromCents(subtotalCents)),
      );
      // Code de réduction : revérifié ici, et compté une seule fois (atomique)
      let discountCents = 0;
      let promoCode: string | null = null;
      if (input.promoCode) {
        const promo = await findPromo(q, input.promoCode);
        if (!promo) throw new OrderError("Ce code de réduction n'existe pas.", "promo");
        const d = computeDiscount(promo, lines, shippingCents);
        if (!d.ok) throw new OrderError(d.error, "promo");
        const took = await q(
          `UPDATE promo_codes SET used = used + 1 WHERE code = $1 AND active AND (max_uses IS NULL OR used < max_uses) RETURNING code`,
          [promo.code],
        );
        if (!took.length) throw new OrderError("Ce code n'est plus disponible.", "promo");
        discountCents = Math.min(d.cents, subtotalCents + shippingCents);
        promoCode = promo.code;
      }
      const [o] = await q<{ id: number }>(
        `INSERT INTO orders (public_token, customer_name, phone, city, address, note, zone_id, zone_name,
                           subtotal_cents, shipping_cents, total_cents, is_demo, request_id, customer_id, discount_cents, promo_code)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
        [
          randomBytes(18).toString("base64url"),
          input.name,
          input.phone,
          pickup ? "" : input.city,
          pickup ? "Retrait en magasin" : input.address,
          input.note ?? "",
          z.id,
          z.name,
          subtotalCents,
          shippingCents,
          subtotalCents + shippingCents - discountCents,
          ctx.demoMode,
          input.requestId ?? null,
          ctx.customerId ?? null,
          discountCents,
          promoCode,
        ],
      );
      await q(
        `UPDATE orders SET number = 'C' || to_char(created_at, 'YYMM') || '-' || lpad(id::text, 5, '0') WHERE id = $1`,
        [o.id],
      );
      for (const l of lines) {
        await q(
          `INSERT INTO order_items (order_id, product_id, slug, name, image, unit_price_cents, qty) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [o.id, l.productId, l.slug, l.name, l.image, l.cents, l.qty],
        );
        await logStock(q, l.productId, -l.qty, "vente", { orderId: o.id });
      }
      return o.id;
    });
  }
}

type OrderRow = {
  id: number;
  number: string;
  public_token: string;
  status: OrderStatus;
  customer_name: string;
  phone: string;
  city: string;
  address: string;
  note: string;
  zone_name: string;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  is_demo: boolean;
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
  city: r.city,
  address: r.address,
  note: r.note,
  zoneName: r.zone_name,
  subtotal: fromCents(r.subtotal_cents),
  shipping: fromCents(r.shipping_cents),
  total: fromCents(r.total_cents),
  isDemo: r.is_demo,
  createdAt: new Date(r.created_at).toISOString(),
  items,
  discount: fromCents(r.discount_cents ?? 0),
  promoCode: r.promo_code,
  adminNote: r.admin_note ?? "",
  paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : null,
  returnedAt: r.returned_at ? new Date(r.returned_at).toISOString() : null,
});

export async function getOrder(
  q: Query,
  by: "id" | "token",
  value: number | string,
): Promise<Order | null> {
  const [row] = await q<OrderRow>(
    `SELECT * FROM orders WHERE ${by === "id" ? "id" : "public_token"} = $1`,
    [value],
  );
  if (!row) return null;
  const items = await q<{
    slug: string;
    name: string;
    image: string | null;
    unit_price_cents: number;
    qty: number;
  }>(
    `SELECT slug, name, image, unit_price_cents, qty FROM order_items WHERE order_id = $1 ORDER BY id`,
    [row.id],
  );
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
  opts: { status?: OrderStatus; search?: string; limit?: number; unpaid?: boolean; includeDemo?: boolean } = {},
) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status) where.push(`status = $${params.push(opts.status)}`);
  // « À encaisser » : expédiées ou livrées, argent pas encore récupéré
  if (opts.unpaid) where.push(`status IN ('expediee','livree') AND paid_at IS NULL AND returned_at IS NULL${opts.includeDemo ? "" : " AND NOT is_demo"}`);
  if (opts.search?.trim()) {
    const i = params.push(`%${opts.search.trim()}%`);
    where.push(
      `(number ILIKE $${i} OR customer_name ILIKE $${i} OR phone ILIKE $${i} OR city ILIKE $${i})`,
    );
  }
  const rows = await q<OrderRow & { item_count: number }>(
    `SELECT o.*, (SELECT coalesce(sum(qty),0)::int FROM order_items WHERE order_id = o.id) AS item_count
     FROM orders o ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY o.created_at DESC, o.id DESC LIMIT ${Math.min(opts.limit ?? 200, 500)}`,
    params,
  );
  return rows.map((r) => ({ ...mapOrder(r), itemCount: r.item_count }));
}

/** Change le statut. Annuler remet le stock ; « dés-annuler » le reprend (si disponible). */
export async function setOrderStatus(db: Db, id: number, next: OrderStatus) {
  await db.tx(async (q) => {
    const [o] = await q<{ status: OrderStatus }>(
      `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
      [id],
    );
    if (!o) throw new Error("Commande introuvable.");
    if (o.status === next) return;
    const items = await q<{
      product_id: number | null;
      qty: number;
      name: string;
    }>(`SELECT product_id, qty, name FROM order_items WHERE order_id = $1`, [
      id,
    ]);
    if (next === "annulee") {
      for (const it of items)
        if (it.product_id) {
          await q(`UPDATE products SET stock = stock + $2 WHERE id = $1`, [it.product_id, it.qty]);
          await logStock(q, it.product_id, it.qty, "annulation", { orderId: id });
        }
    } else if (o.status === "annulee") {
      for (const it of items) {
        if (!it.product_id) continue;
        const ok = await q(
          `UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2 RETURNING id`,
          [it.product_id, it.qty],
        );
        if (!ok.length)
          throw new Error(
            `Stock insuffisant pour réactiver la commande (« ${it.name} »).`,
          );
        await logStock(q, it.product_id, -it.qty, "reactivation", { orderId: id });
      }
    }
    await q(`UPDATE orders SET status = $2, updated_at = now() WHERE id = $1`, [
      id,
      next,
    ]);
  });
}

/** Note interne, encaissement. */
export async function updateOrderMeta(q: Query, id: number, patch: { adminNote?: string; paid?: boolean }) {
  if (patch.adminNote !== undefined) await q(`UPDATE orders SET admin_note = $2, updated_at = now() WHERE id = $1`, [id, patch.adminNote.slice(0, 2000)]);
  if (patch.paid !== undefined) await q(`UPDATE orders SET paid_at = ${patch.paid ? "now()" : "NULL"}, updated_at = now() WHERE id = $1`, [id]);
}

/** Retour d'une commande livrée : les articles reviennent en stock (une seule fois). */
export async function recordReturn(db: Db, id: number) {
  await db.tx(async (q) => {
    const [o] = await q<{ status: OrderStatus; returned_at: string | null }>(`SELECT status, returned_at FROM orders WHERE id = $1 FOR UPDATE`, [id]);
    if (!o) throw new Error("Commande introuvable.");
    if (o.returned_at) throw new Error("Le retour de cette commande est déjà enregistré.");
    if (!["expediee", "livree"].includes(o.status)) throw new Error("Seule une commande expédiée ou livrée peut faire l'objet d'un retour.");
    const items = await q<{ product_id: number | null; qty: number }>(`SELECT product_id, qty FROM order_items WHERE order_id = $1`, [id]);
    for (const it of items)
      if (it.product_id) {
        await q(`UPDATE products SET stock = stock + $2 WHERE id = $1`, [it.product_id, it.qty]);
        await logStock(q, it.product_id, it.qty, "retour", { orderId: id });
      }
    await q(`UPDATE orders SET returned_at = now(), paid_at = NULL, updated_at = now() WHERE id = $1`, [id]);
  });
}

export async function orderStats(q: Query) {
  const [s] = await q<{
    pending: number;
    today: number;
    month_cents: number;
    total: number;
  }>(
    `SELECT
       count(*) FILTER (WHERE status = 'nouvelle')::int AS pending,
       count(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS today,
       coalesce(sum(total_cents) FILTER (WHERE status <> 'annulee' AND created_at >= date_trunc('month', now())), 0)::int AS month_cents,
       count(*)::int AS total
     FROM orders`,
  );
  return {
    pending: s.pending,
    today: s.today,
    monthRevenue: fromCents(s.month_cents),
    total: s.total,
  };
}
