import { requireManager } from "@/lib/auth";
import type { Metadata } from "next";
import { getDb } from "@/lib/db";
import { periodOf, salesStats } from "@/lib/analytics";
import { formatPrice } from "@/lib/format";
import { STATUS_LABELS, ORDER_STATUSES } from "@/lib/order-status";
import { Card, PageHeader } from "@/components/admin/ui";
import { HBars, Kpi, PeriodTabs, VBars } from "@/components/admin/charts";

export const metadata: Metadata = { title: "Statistiques" };

const pct = (v: number) => `${Math.round(v * 100)} %`;
const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireManager();
  const days = periodOf((await searchParams).periode);
  const s = await salesStats((await getDb()).query, days);
  // Évolution : un point par jour de la période (jours sans commande à 0)
  const series = Array.from({ length: Math.min(days, 90) }, (_, i) => {
    const d = new Date(Date.now() - (Math.min(days, 90) - 1 - i) * 86400000).toISOString().slice(0, 10);
    return { d, v: s.byDay.find((x) => x.day === d)?.revenue ?? 0 };
  });
  const box = "p-5 md:p-6";
  return (
    <>
      <PageHeader title="Statistiques" subtitle="Analyse des ventes sur la période choisie (commandes annulées exclues du chiffre d'affaires).">
        <PeriodTabs base="/admin/statistiques" value={days} />
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Chiffre d'affaires" value={formatPrice(Math.round(s.kpis.revenue))} hint={s.kpis.discount ? `dont ${formatPrice(s.kpis.discount)} de réductions` : undefined} />
        <Kpi label="Commandes" value={String(s.kpis.orders)} hint={`Panier moyen ${formatPrice(Math.round(s.kpis.avgBasket))}`} />
        <Kpi label="Taux de confirmation" value={pct(s.kpis.confirmRate)} tone={s.kpis.confirmRate >= 0.7 ? "good" : undefined} hint="Commandes confirmées sur commandes traitées" />
        <Kpi label="Taux d'annulation" value={pct(s.kpis.cancelRate)} tone={s.kpis.cancelRate > 0.25 ? "warn" : undefined} />
      </div>

      <Card className={`mt-5 ${box}`}>
        <h2 className="mb-5 font-extrabold">Chiffre d&apos;affaires par jour</h2>
        <VBars values={series.map((x) => x.v)} labels={series.map((x) => x.d.slice(8, 10) + "/" + x.d.slice(5, 7))} format={(v) => formatPrice(Math.round(v))} every={Math.ceil(series.length / 10)} />
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Ventes par rayon</h2>
          <HBars items={s.byCategory.map((x) => ({ label: x.label, value: x.value, sub: `${x.qty} vendu(s)` }))} format={(v) => formatPrice(Math.round(v))} empty="Aucune vente sur la période." />
        </Card>
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Ventes par marque</h2>
          <HBars items={s.byBrand.map((x) => ({ label: x.label, value: x.value, sub: `${x.qty} vendu(s)` }))} format={(v) => formatPrice(Math.round(v))} empty="Aucune vente sur la période." />
        </Card>
        <Card className={box}>
          <h2 className="font-extrabold">Heures de commande</h2>
          <p className="mb-5 text-xs text-muted">Quand vos clients commandent-ils ? (heure du Maroc)</p>
          <VBars values={s.byHour} labels={s.byHour.map((_, h) => `${h} h`)} format={(v) => `${v} cde`} height={120} every={3} />
        </Card>
        <Card className={box}>
          <h2 className="font-extrabold">Jours de la semaine</h2>
          <p className="mb-5 text-xs text-muted">Nombre de commandes par jour.</p>
          <VBars values={s.byWeekday} labels={DAYS} format={(v) => `${v} cde`} height={120} />
        </Card>
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Commandes par ville</h2>
          <HBars items={s.byCity} format={(v) => `${v}`} empty="La répartition par ville apparaîtra avec les commandes." />
        </Card>
        <Card className={box}>
          <h2 className="mb-4 font-extrabold">Répartition par statut</h2>
          <HBars items={ORDER_STATUSES.map((st) => ({ label: STATUS_LABELS[st], value: s.byStatus[st] ?? 0 })).filter((x) => x.value)} format={(v) => `${v}`} empty="Aucune commande sur la période." />
        </Card>
      </div>
    </>
  );
}
