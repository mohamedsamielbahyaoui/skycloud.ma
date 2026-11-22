import { getAdmin } from "@/lib/auth";
import { getDb, fromCents } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { STATUS_LABELS, type OrderStatus } from "@/lib/order-status";
import { exportDemoSeed } from "@/lib/demo-orders";

/** Exports CSV du back-office (produits, commandes, clients). Session administrateur obligatoire. */
export async function GET(_req: Request, { params }: { params: Promise<{ type: string }> }) {
  if (!(await getAdmin())) return new Response("Non autorisé", { status: 401 });
  const { type } = await params;
  const db = await getDb();
  // Instantané des commandes de démonstration générées (JSON, rechargeable avec « npm run demo:import »)
  if (type === "demo") {
    const orders = await exportDemoSeed(db.query);
    return new Response(JSON.stringify({ format: "commandes-fictives/1", exportedAt: new Date().toISOString(), count: orders.length, orders }, null, 1), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="commandes-fictives.json"`, "Cache-Control": "no-store" },
    });
  }
  let rows: (string | number | boolean | null)[][];

  if (type === "produits") {
    const r = await db.query<{ slug: string; sku: string; name: string; brand: string; category: string; price_cents: number; promo_cents: number | null; stock: number; active: boolean; featured: boolean }>(
      `SELECT slug, sku, name, brand, category, price_cents, promo_cents, stock, active, featured FROM products ORDER BY category, name`,
    );
    rows = [["slug", "reference", "nom", "marque", "categorie", "prix", "prix_promo", "stock", "actif", "a_la_une"], ...r.map((p) => [p.slug, p.sku, p.name, p.brand, p.category, fromCents(p.price_cents), p.promo_cents === null ? null : fromCents(p.promo_cents), p.stock, p.active, p.featured])];
  } else if (type === "commandes") {
    const r = await db.query<{ number: string; created_at: Date; status: OrderStatus; customer_name: string; phone: string; city: string; address: string; zone_name: string; note: string; subtotal_cents: number; shipping_cents: number; total_cents: number; is_demo: boolean; items: string }>(
      `SELECT o.*, (SELECT string_agg(i.qty || ' × ' || i.name, ' | ' ORDER BY i.id) FROM order_items i WHERE i.order_id = o.id) AS items FROM orders o ORDER BY o.created_at DESC`,
    );
    rows = [
      ["numero", "date", "statut", "client", "telephone", "ville", "adresse", "reception", "remarque", "articles", "sous_total", "livraison", "total", "fictive"],
      ...r.map((o) => [o.number, new Date(o.created_at).toISOString().slice(0, 16).replace("T", " "), STATUS_LABELS[o.status], o.customer_name, o.phone, o.city, o.address, o.zone_name, o.note, o.items, fromCents(o.subtotal_cents), fromCents(o.shipping_cents), fromCents(o.total_cents), o.is_demo]),
    ];
  } else if (type === "clients") {
    const r = await db.query<{ phone: string; name: string; city: string; n: number; total: number; last: Date }>(CLIENTS_SQL);
    rows = [["telephone", "nom", "ville", "commandes", "total_commande", "derniere_commande"], ...r.map((c) => [c.phone, c.name, c.city, c.n, fromCents(c.total), new Date(c.last).toISOString().slice(0, 10)])];
  } else return new Response("Introuvable", { status: 404 });

  return new Response(toCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}

/** Un client = un numéro de téléphone ; les commandes annulées ne comptent pas dans le total. */
const CLIENTS_SQL = `
  SELECT phone,
         (array_agg(customer_name ORDER BY created_at DESC))[1] AS name,
         (array_agg(city ORDER BY created_at DESC))[1] AS city,
         count(*)::int AS n,
         coalesce(sum(total_cents) FILTER (WHERE status <> 'annulee'), 0)::int AS total,
         max(created_at) AS last
  FROM orders GROUP BY phone ORDER BY max(created_at) DESC`;
