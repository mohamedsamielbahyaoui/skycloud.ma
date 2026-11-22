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
import { delta, periodOf, salesStats, spark } from "@/lib/analytics";
import { HBars, PeriodTabs, SegmentedBar, StatTile, STATUS_COLORS } from "@/components/admin/charts";
import { TrendChart } from "@/components/admin/TrendChart";
import { DemoOrdersCard } from "@/components/admin/DemoOrdersCard";
import { getAdmin } from "@/lib/auth";
import { countDemoSeed } from "@/lib/demo-orders";
import { isDemoMode } from "@/lib/store";
import { ORDER_STATUSES, STATUS_LABELS } from "@/lib/order-status";
import { listOrders, orderStats } from "@/lib/orders";
import { formatDate, formatPrice } from "@/lib/format";
import { Card, DemoTag, PageHeader, StatusBadge } from "@/components/admin/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const days = periodOf((await searchParams).periode);
  const db = await getDb();
  const demo = isDemoMode();
  const admin = await getAdmin();
  const [stats, recent, low, [counts], sales, seeded] = await Promise.all([
    orderStats(db.query),
    listOrders(db.query, { limit: 6 }),
    // Seuil d'alerte propre à chaque produit (3 par défaut)
    db.query<{ id: number; name: string; stock: number }>(
      `SELECT id, name, stock FROM products WHERE active AND stock <= coalesce((extra->>'lowStock')::int, 3) ORDER BY stock, name LIMIT 8`,
    ),
    db.query<{ products: number; inactive: number }>(
      `SELECT count(*) FILTER (WHERE active)::int AS products, count(*) FILTER (WHERE NOT active)::int AS inactive FROM products`,
    ),
    salesStats(db.query, days, { includeDemo: demo }),
    demo && admin?.role === "admin" ? countDemoSeed(db.query) : Promise.resolve(-1),
  ]);
  const versus = `vs ${days} j précédents`;
  const statusParts = ORDER_STATUSES.map((st) => ({ key: st, label: STATUS_LABELS[st], value: sales.byStatus[st] ?? 0, color: STATUS_COLORS[st] }));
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
      >
        <PeriodTabs base="/admin" value={days} />
      </PageHeader>
      {stats.pending > 0 && (
        <Link href="/admin/commandes?statut=nouvelle" className="mb-4 flex items-center justify-between gap-3 rounded-card bg-ink px-5 py-4 text-white transition hover:bg-ink/90">
          <span>
            <span className="block font-bold">
              {stats.pending} commande{stats.pending > 1 ? "s" : ""} à confirmer
            </span>
            <span className="text-[13px] text-white/70">Appelez ou écrivez au client sur WhatsApp pour valider la livraison.</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 rounded-btn bg-white px-4 py-2 text-[13px] font-bold text-ink">
            Traiter maintenant <ArrowRight className="size-4" />
          </span>
        </Link>
      )}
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

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={`Chiffre d'affaires · ${days} j`} value={formatPrice(Math.round(sales.kpis.revenue))} change={delta(sales.kpis.revenue, sales.prev.revenue)} versus={versus} trend={spark(sales.series.map((p) => p.revenue))} />
        <StatTile label={`Commandes · ${days} j`} value={String(sales.kpis.orders)} change={delta(sales.kpis.orders, sales.prev.orders)} versus={versus} trend={spark(sales.series.map((p) => p.orders))} />
        <StatTile label="Panier moyen" value={formatPrice(Math.round(sales.kpis.avgBasket))} change={delta(sales.kpis.avgBasket, sales.prev.avgBasket)} versus={versus} />
        <Link href="/admin/commandes?vue=a-encaisser" className="block transition hover:-translate-y-0.5">
          <StatTile label={`À encaisser (${sales.kpis.unpaidCount})`} value={formatPrice(Math.round(sales.kpis.unpaid))} hint="Expédiées ou livrées, pas encore encaissées." />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-extrabold">Chiffre d&apos;affaires {sales.granularity === "week" ? "par semaine" : "par jour"}</h2>
              <p className="text-xs text-muted">Commandes non annulées · {days} derniers jours</p>
            </div>
            <Link href={`/admin/statistiques?periode=${days}`} className="flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
              Statistiques <ArrowRight className="size-4" />
            </Link>
          </div>
          <TrendChart points={sales.series.map((p) => ({ label: p.label, value: p.revenue }))} unit="dh" ariaLabel={`Chiffre d'affaires sur ${days} jours`} />
        </Card>
        <Card className="p-5">
          <h2 className="font-extrabold">Statuts des commandes</h2>
          <p className="mb-4 text-xs text-muted">{sales.kpis.orders} commande{sales.kpis.orders > 1 ? "s" : ""} · taux de confirmation {Math.round(sales.kpis.confirmRate * 100)} %</p>
          <SegmentedBar parts={statusParts} />
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="mb-3 text-[13px] font-bold">Livraisons par zone</h3>
            <HBars items={sales.byZone} format={(v) => `${v} cde`} empty="Aucune livraison sur la période." />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-extrabold">Meilleures ventes</h2>
            <Link href={`/admin/statistiques?periode=${days}`} className="flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
              Statistiques <ArrowRight className="size-4" />
            </Link>
          </div>
          <HBars items={sales.best.map((b) => ({ label: b.name, value: b.qty, sub: formatPrice(Math.round(b.revenue)) }))} format={(v) => `${v} vendu${v > 1 ? "s" : ""}`} empty="Les produits les plus vendus apparaîtront ici." />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-extrabold">Commandes par ville</h2>
          <HBars items={sales.byCity} format={(v) => `${v}`} empty="La répartition par ville apparaîtra avec les commandes." />
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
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
      {seeded >= 0 && <DemoOrdersCard seeded={seeded} />}
    </>
  );
}
