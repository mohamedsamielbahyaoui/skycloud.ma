import { requireManager } from "@/lib/auth";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/PlainLink";
import { fetchCategories, fetchProducts, promoActive } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { listPromos, promoStatus } from "@/lib/promo";
import { Card, PageHeader } from "@/components/admin/ui";
import { Kpi } from "@/components/admin/charts";
import { PromoManager } from "@/components/admin/PromoManager";

export const metadata: Metadata = { title: "Promotions" };

export default async function PromotionsPage() {
  await requireManager();
  const db = await getDb();
  const [promos, categories, products, [{ n: withCode }]] = await Promise.all([
    listPromos(db.query),
    fetchCategories(db.query),
    fetchProducts(db.query),
    db.query<{ n: number }>(`SELECT count(*) AS n FROM orders WHERE promo_code IS NOT NULL AND status <> 'annulee'`),
  ]);
  const sales = products.filter((p) => p.promoPrice != null && p.promoPrice < p.price);
  return (
    <>
      <PageHeader title="Promotions" subtitle="Codes de réduction et prix barrés." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Kpi label="Codes actifs" value={String(promos.filter((p) => promoStatus(p) === "actif").length)} />
        <Kpi label="Ventes avec un code" value={String(withCode)} />
        <Kpi label="Produits en prix barré" value={String(sales.length)} />
      </div>
      <PromoManager promos={promos} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />
      <Card className="mt-6">
        <h2 className="border-b border-line px-5 py-4 font-extrabold">Prix barrés en cours</h2>
        {sales.length ? (
          <ul className="divide-y divide-line">
            {sales.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/produits/${p.id}`} className="flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-surface">
                  <span className="relative size-11 shrink-0 overflow-hidden rounded-[10px] bg-surface">{p.images[0] && <Image src={p.images[0]} alt="" fill sizes="44px" className="object-contain p-1 mix-blend-multiply" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 font-semibold">{p.name}</span>
                    <span className="text-xs text-muted">
                      {promoActive(p.extra) ? "En cours" : "Programmée"}
                      {p.extra.promoEnd && ` · jusqu'au ${new Date(p.extra.promoEnd).toLocaleDateString("fr-FR")}`}
                    </span>
                  </span>
                  <span className="tabular text-xs text-muted line-through">{formatPrice(p.price)}</span>
                  <span className="tabular font-bold text-danger">{formatPrice(p.promoPrice!)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-muted">Aucun prix barré. Ajoutez un prix promotionnel dans l&apos;onglet « Prix & stock » d&apos;une fiche produit.</p>
        )}
      </Card>
    </>
  );
}
