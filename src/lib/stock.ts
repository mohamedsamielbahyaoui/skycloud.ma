/** Historique des mouvements de stock (ventes, annulations, retours, réceptions, ajustements). */
import type { Query } from "./db";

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

/** À appeler APRÈS la mise à jour du stock : le stock final est relevé dans la même requête. */
export async function logStock(q: Query, productId: number, delta: number, reason: StockReason, opts: { orderId?: number | null; note?: string } = {}) {
  if (!delta) return;
  await q(
    `INSERT INTO stock_movements (product_id, product_name, delta, reason, note, order_id, stock_after)
     SELECT id, name, $2, $3, $4, $5, stock FROM products WHERE id = $1`,
    [productId, delta, reason, (opts.note ?? "").slice(0, 200), opts.orderId ?? null],
  );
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
