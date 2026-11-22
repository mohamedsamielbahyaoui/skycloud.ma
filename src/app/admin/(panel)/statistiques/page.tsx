import { requireManager } from "@/lib/auth";
import type { Metadata } from "next";
import { getDb } from "@/lib/db";
import { delta, periodOf, salesStats, spark } from "@/lib/analytics";
import { formatPrice } from "@/lib/format";
import { isDemoMode } from "@/lib/store";
import { STATUS_LABELS, ORDER_STATUSES } from "@/lib/order-status";
import { Card, PageHeader } from "@/components/admin/ui";
import { HBars, Heatmap, PeriodTabs, SegmentedBar, StatTile, STATUS_COLORS, VBars } from "@/components/admin/charts";
import { TrendChart } from "@/components/admin/TrendChart";

export const metadata: Metadata = { title: "Statistiques" };

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireManager();
  const days = periodOf((await searchParams).periode);
  const s = await salesStats((await getDb()).query, days, { includeDemo: isDemoMode() });
  const versus = `vs ${days} j précédents`;
  const per = s.granularity === "week" ? "par semaine" : "par jour";
  const box = "p-5 md:p-6";
  return (
    <>
      <PageHeader title="Statistiques" subtitle="Analyse des ventes sur la période choisie (commandes annulées exclues du chiffre d'affaires).">
        <PeriodTabs base="/admin/statistiques" value={days} />
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Chiffre d'affaires" value={formatPrice(Math.round(s.kpis.revenue))} change={delta(s.kpis.revenue, s.prev.revenue)} versus={versus} trend={spark(s.series.map((p) => p.revenue))} />
        <StatTile label="Commandes" value={String(s.kpis.orders)} change={delta(s.kpis.orders, s.prev.orders)} versus={versus} trend={spark(s.series.map((p) => p.orders))} />
        <StatTile label="Panier moyen" value={formatPrice(Math.round(s.kpis.avgBasket))} change={delta(s.kpis.avgBasket, s.prev.avgBasket)} versus={versus} />
        <StatTile label="Taux d'annulation" value={`${Math.round(s.kpis.cancelRate * 100)} %`} change={s.prev.orders ? s.kpis.cancelRate - s.prev.cancelRate : null} versus={versus} upIsGood={false} points />
      </div>

      <Card className={`mt-5 ${box}`}>
        <h2 className="font-extrabold">Chiffre d&apos;affaires {per}</h2>
        <p className="mb-4 text-xs text-muted">
          Total {formatPrice(Math.round(s.kpis.revenue))}
          {s.kpis.discount ? ` · dont ${formatPrice(s.kpis.discount)} de réductions` : ""} · survolez la courbe pour lire chaque valeur
        </p>
        <TrendChart points={s.series.map((p) => ({ label: p.label, value: p.revenue }))} unit="dh" height={260} ariaLabel={`Chiffre d'affaires ${per} sur ${days} jours`} />
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className={box}>
          <h2 className="font-extrabold">Commandes {per}</h2>
          <p className="mb-5 text-xs text-muted">{s.kpis.orders} commande{s.kpis.orders > 1 ? "s" : ""} sur la période, annulées exclues du graphique.</p>
          <VBars values={s.series.map((p) => p.orders)} labels={s.series.map((p) => p.label)} format={(v) => `${v} cde`} height={150} every={Math.ceil(s.series.length / 8)} />
        </Card>
        <Card className={box}>
          <h2 className="font-extrabold">Statuts des commandes</h2>
          <p className="mb-4 text-xs text-muted">Taux de confirmation {Math.round(s.kpis.confirmRate * 100)} % (commandes traitées)</p>
          <SegmentedBar parts={ORDER_STATUSES.map((st) => ({ key: st, label: STATUS_LABELS[st], value: s.byStatus[st] ?? 0, color: STATUS_COLORS[st] }))} />
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="mb-3 text-[13px] font-bold">Livraisons par zone</h3>
            <HBars items={s.byZone} format={(v) => `${v} cde`} empty="Aucune livraison sur la période." />
          </div>
        </Card>
      </div>

      <Card className={`mt-5 ${box}`}>
        <h2 className="font-extrabold">Quand vos clients commandent</h2>
        <p className="mb-1 text-xs text-muted">Nombre de commandes par jour de la semaine et par heure (heure du Maroc).</p>
        <Heatmap matrix={s.heatmap} />
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Ventes par catégorie</h2>
          <HBars items={s.byCategory.map((x) => ({ label: x.label, value: x.value, sub: `${x.qty} vendu(s)` }))} format={(v) => formatPrice(Math.round(v))} empty="Aucune vente sur la période." />
        </Card>
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Ventes par marque</h2>
          <HBars items={s.byBrand.map((x) => ({ label: x.label, value: x.value, sub: `${x.qty} vendu(s)` }))} format={(v) => formatPrice(Math.round(v))} empty="Aucune vente sur la période." />
        </Card>
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Meilleures ventes</h2>
          <HBars items={s.best.map((b) => ({ label: b.name, value: b.qty, sub: formatPrice(Math.round(b.revenue)) }))} format={(v) => `${v} vendu${v > 1 ? "s" : ""}`} empty="Les produits les plus vendus apparaîtront ici." />
        </Card>
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Commandes par ville</h2>
          <HBars items={s.byCity} format={(v) => `${v}`} empty="La répartition par ville apparaîtra avec les commandes." />
        </Card>
      </div>
    </>
  );
}
