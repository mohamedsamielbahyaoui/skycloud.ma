/** Historique des mouvements de stock (ventes, annulations, retours, réceptions, ajustements). */
import type { Query, Statement } from "./db";

export type StockReason = "vente" | "annulation" | "reactivation" | "retour" | "reception" | "ajustement" | "creation";
export const STOCK_REASONS: Record<StockReason, string> = {
  vente: "Vente",
  annulation: "Commande annulée",
  reactivation: "Commande réactivée",
  retour: "Retour client",
  reception: "Réception fournisseur",
  ajustement: "Ajustement manuel",
  creation: "Création du produit",
};

type LogOpts = { orderId?: number | null; orderToken?: string; note?: string };

/**
 * Ligne d'historique sous forme d'instruction SQL, à placer APRÈS la mise à jour du stock
 * (le stock final est relevé dans la même instruction). Peut être envoyée dans un lot atomique (db.batch).
 */
export function stockLogStatement(productRef: number | { slug: string }, delta: number, reason: StockReason, opts: LogOpts = {}): Statement {
  const orderRef = opts.orderToken ? `(SELECT id FROM orders WHERE public_token = $5)` : `$5`;
  const where = typeof productRef === "number" ? "id = $1" : "slug = $1";
  return {
    text: `INSERT INTO stock_movements (product_id, product_name, delta, reason, note, order_id, stock_after)
     SELECT id, name, $2, $3, $4, ${orderRef}, stock FROM products WHERE ${where}`,
    params: [typeof productRef === "number" ? productRef : productRef.slug, delta, reason, (opts.note ?? "").slice(0, 200), opts.orderToken ?? opts.orderId ?? null],
  };
}

/** À appeler APRÈS la mise à jour du stock : le stock final est relevé dans la même requête. */
export async function logStock(q: Query, productId: number, delta: number, reason: StockReason, opts: LogOpts = {}) {
  if (!delta) return;
  const s = stockLogStatement(productId, delta, reason, opts);
  await q(s.text, s.params);
}

export type StockMovement = { id: number; productId: number | null; productName: string; delta: number; reason: StockReason; note: string; orderId: number | null; stockAfter: number | null; createdAt: string };

export async function listMovements(q: Query, limit = 60) {
  const rows = await q<{ id: number; product_id: number | null; product_name: string; delta: number; reason: StockReason; note: string; order_id: number | null; stock_after: number | null; created_at: string | Date }>(
    `SELECT * FROM stock_movements ORDER BY created_at DESC, id DESC LIMIT ${Math.min(limit, 500)}`,
  );
  return rows.map(
    (r): StockMovement => ({
      id: r.id,
      productId: r.product_id,
      productName: r.product_name,
      delta: r.delta,
      reason: r.reason,
      note: r.note,
      orderId: r.order_id,
      stockAfter: r.stock_after,
      createdAt: new Date(r.created_at).toISOString(),
    }),
  );
}
