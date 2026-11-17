import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { Listing, type SearchParams } from "@/components/shop/Listing";

export const metadata: Metadata = { title: "Recherche", robots: { index: false }, alternates: { canonical: null } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 80) ?? "";
  return (
    <Listing
      title={q ? `Résultats pour « ${q} »` : t("Recherche")}
      breadcrumb={[{ label: t("Recherche") }]}
      basePath="/recherche"
      searchParams={sp}
      emptyHint={t("Vérifiez l'orthographe, essayez un mot plus court ou parcourez les catégories.")}
    />
  );
}
