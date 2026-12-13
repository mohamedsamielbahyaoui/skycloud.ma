import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { fetchProducts } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { listMovements, STOCK_REASONS } from "@/lib/stock";
import { Card, PageHeader } from "@/components/admin/ui";
import { Kpi } from "@/components/admin/charts";
import { StockEditor } from "@/components/admin/StockEditor";

export const metadata: Metadata = { title: "Stock" };

export default async function StockPage() {
  const db = await getDb();
  const [products, moves] = await Promise.all([fetchProducts(db.query), listMovements(db.query, 60)]);
  const rows = products
    .map((p) => ({ id: p.id, name: p.name, sku: p.sku, image: p.images[0] ?? null, stock: p.stock, threshold: p.extra.lowStock ?? 3, active: p.active }))
    .sort((a, b) => a.stock - a.threshold - (b.stock - b.threshold) || a.name.localeCompare(b.name, "fr"));
  const units = products.reduce((a, p) => a + p.stock, 0);
  const value = products.reduce((a, p) => a + p.stock * (p.promoPrice ?? p.price), 0);
  const low = rows.filter((r) => r.stock <= r.threshold).length;
  return (
    <>
      <PageHeader title="Stock" subtitle="Modifiez les quantités dans le tableau, puis enregistrez en une fois avec le motif." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Unités en stock" value={String(units)} />
        <Kpi label="Valeur du stock (prix de vente)" value={formatPrice(Math.round(value))} />
        <Kpi label="Sous le seuil d'alerte" value={String(low)} tone={low ? "warn" : "good"} />
        <Kpi label="Produits suivis" value={String(products.length)} />
      </div>
      <StockEditor rows={rows} />
      <Card className="mt-6">
        <h2 className="border-b border-line px-5 py-4 font-extrabold">Mouvements récents</h2>
        {moves.length ? (
          <ul className="divide-y divide-line text-sm">
            {moves.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                <span className={`tabular w-12 shrink-0 text-right font-bold ${m.delta > 0 ? "text-success" : "text-danger"}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 font-medium">{m.productName}</span>
                  <span className="text-xs text-muted">
                    {STOCK_REASONS[m.reason] ?? m.reason}
                    {m.note && ` · ${m.note}`}
                    {m.orderId && (
                      <>
                        {" · "}
                        <Link href={`/admin/commandes/${m.orderId}`} className="underline underline-offset-2 hover:text-ink">
                          voir la commande
                        </Link>
                      </>
                    )}
                  </span>
                </span>
                <span className="tabular text-xs text-muted">stock : {m.stockAfter ?? "—"}</span>
                <span className="text-xs text-muted">{formatDate(m.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-muted">Commandes, annulations, retours, réceptions et ajustements apparaîtront ici.</p>
        )}
      </Card>
    </>
  );
}
