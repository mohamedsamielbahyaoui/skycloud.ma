/**
 * Commandes. Règles :
 *  - les prix viennent TOUJOURS de la base, jamais du navigateur ;
 *  - le stock est décrémenté dans la même transaction (pas de survente) ;
 *  - une commande annulée remet les articles en stock.
 */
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
};

export class OrderError extends Error {
  constructor(
    message: string,
    public code: "empty" | "zone" | "unavailable" | "stock",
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
      }[] = [];
      for (const [slug, qty] of wanted) {
        // Décrément atomique : n'aboutit que si le stock suffit
        const rows = await q<{
          id: number;
          name: string;
          images: string[];
          price_cents: number;
          promo_cents: number | null;
        }>(
          `UPDATE products SET stock = stock - $2, updated_at = now()
         WHERE slug = $1 AND active AND stock >= $2
         RETURNING id, name, images, price_cents, promo_cents`,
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
          r.promo_cents != null && r.promo_cents < r.price_cents
            ? r.promo_cents
            : r.price_cents;
        lines.push({
          productId: r.id,
          slug,
          name: r.name,
          image: r.images?.[0] ?? null,
          cents,
          qty,
        });
      }

      const subtotalCents = lines.reduce((a, l) => a + l.cents * l.qty, 0);
      const shippingCents = toCents(
        shippingFee(z, fromCents(subtotalCents)),
      );
      const [o] = await q<{ id: number }>(
        `INSERT INTO orders (public_token, customer_name, phone, city, address, note, zone_id, zone_name,
                           subtotal_cents, shipping_cents, total_cents, is_demo, request_id, customer_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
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
          subtotalCents + shippingCents,
          ctx.demoMode,
          input.requestId ?? null,
          ctx.customerId ?? null,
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
  opts: { status?: OrderStatus; search?: string; limit?: number } = {},
) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status) where.push(`status = $${params.push(opts.status)}`);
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
        if (it.product_id)
          await q(`UPDATE products SET stock = stock + $2 WHERE id = $1`, [
            it.product_id,
            it.qty,
          ]);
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
      }
    }
    await q(`UPDATE orders SET status = $2, updated_at = now() WHERE id = $1`, [
      id,
      next,
    ]);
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
