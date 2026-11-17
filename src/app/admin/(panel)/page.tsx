import Link from "next/link";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import {
  ArrowRight,
  Clock,
  Package,
  ShoppingCart,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import { getDb } from "@/lib/db";
import { listOrders, orderStats } from "@/lib/orders";
import { formatDate, formatPrice } from "@/lib/format";
import { Card, DemoTag, PageHeader, StatusBadge } from "@/components/admin/ui";

export default async function Dashboard() {
  const db = await getDb();
  const [stats, recent, low, [counts]] = await Promise.all([
    orderStats(db.query),
    listOrders(db.query, { limit: 6 }),
    db.query<{ id: number; name: string; stock: number }>(
      `SELECT id, name, stock FROM products WHERE active AND stock <= 3 ORDER BY stock, name LIMIT 8`,
    ),
    db.query<{ products: number; inactive: number }>(
      `SELECT count(*) FILTER (WHERE active)::int AS products, count(*) FILTER (WHERE NOT active)::int AS inactive FROM products`,
    ),
  ]);
  const tiles = [
    {
      label: "Commandes à traiter",
      value: String(stats.pending),
      icon: Clock,
      href: "/admin/commandes?statut=nouvelle",
      accent: stats.pending > 0,
    },
    {
      label: "Commandes aujourd'hui",
      value: String(stats.today),
      icon: ShoppingCart,
      href: "/admin/commandes",
    },
    {
      label: "Chiffre du mois",
      value: formatPrice(stats.monthRevenue),
      icon: TrendingUp,
      href: "/admin/commandes",
    },
    {
      label: "Produits en ligne",
      value: String(counts.products),
      icon: Package,
      href: "/admin/produits",
    },
  ];
  return (
    <>
      <AutoRefresh />
      <PageHeader
        title="Tableau de bord"
        subtitle="L'activité de la boutique en un coup d'œil."
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className={`group rounded-card p-5 ring-1 transition hover:-translate-y-0.5 hover:shadow-soft ${t.accent ? "bg-ink text-white ring-ink" : "bg-white ring-line"}`}
          >
            <t.icon
              className={`size-5 ${t.accent ? "text-highlight" : "text-accent"}`}
              strokeWidth={1.8}
            />
            <p className="tabular font-display mt-4 text-[28px] font-extrabold leading-none tracking-tight">
              {t.value}
            </p>
            <p
              className={`mt-1.5 text-[13px] ${t.accent ? "text-white/70" : "text-muted"}`}
            >
              {t.label}
            </p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-extrabold">Dernières commandes</h2>
            <Link
              href="/admin/commandes"
              className="flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline"
            >
              Tout voir <ArrowRight className="size-4" />
            </Link>
          </div>
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/commandes/${o.id}`}
                    className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-surface"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <span className="tabular">{o.number}</span>{" "}
                        {o.isDemo && <DemoTag />}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {o.customerName} · {o.city} · {formatDate(o.createdAt)}
                      </p>
                    </div>
                    <StatusBadge status={o.status} />
                    <span className="tabular w-24 text-right text-sm font-bold">
                      {formatPrice(o.total)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-muted">
              Aucune commande pour le moment.
            </p>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2 border-b border-line px-5 py-4">
            <TriangleAlert className="size-[18px] text-amber-600" />
            <h2 className="font-extrabold">Stock faible</h2>
          </div>
          {low.length ? (
            <ul className="divide-y divide-line">
              {low.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/admin/produits/${p.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition hover:bg-surface"
                  >
                    <span className="truncate">{p.name}</span>
                    <span
                      className={`tabular shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${p.stock === 0 ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`}
                    >
                      {p.stock === 0
                        ? "Rupture"
                        : `${p.stock} restant${p.stock > 1 ? "s" : ""}`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-muted">
              Tous les produits ont du stock.
            </p>
          )}
          {counts.inactive > 0 && (
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              {counts.inactive} produit{counts.inactive > 1 ? "s" : ""} masqué
              {counts.inactive > 1 ? "s" : ""} de la boutique.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
