"use server";

import { fromCents, getDb } from "@/lib/db";
import type { OrderStatus } from "@/lib/order-status";
import { cleanTokens } from "@/lib/session-orders";

export type SessionOrder = { number: string; token: string; status: OrderStatus; total: number; createdAt: string; items: number; image: string | null; names: string[] };


/** Résumé des commandes de la visite en cours (le jeton secret de chaque commande sert de clé, comme la page de suivi). */
export async function sessionOrderSummaries(tokens: string[]): Promise<SessionOrder[]> {
  const list = cleanTokens(tokens);
  if (!list.length) return [];
  const db = await getDb();
  const rows = await db.query<{ id: number; number: string; public_token: string; status: OrderStatus; total_cents: number; created_at: string }>(
    `SELECT id, number, public_token, status, total_cents, created_at FROM orders WHERE public_token IN (SELECT value FROM json_each($1)) ORDER BY id DESC`,
    [list],
  );
  if (!rows.length) return [];
  const items = await db.query<{ order_id: number; name: string; image: string | null; qty: number }>(
    `SELECT order_id, name, image, qty FROM order_items WHERE order_id IN (SELECT value FROM json_each($1)) ORDER BY id`,
    [rows.map((r) => r.id)],
  );
  return rows.map((r) => {
    const mine = items.filter((i) => i.order_id === r.id);
    return {
      number: r.number,
      token: r.public_token,
      status: r.status,
      total: fromCents(r.total_cents),
      createdAt: new Date(r.created_at).toISOString(),
      items: mine.reduce((a, i) => a + i.qty, 0),
      image: mine.find((i) => i.image)?.image ?? null,
      names: mine.map((i) => i.name).slice(0, 3),
    };
  });
}
