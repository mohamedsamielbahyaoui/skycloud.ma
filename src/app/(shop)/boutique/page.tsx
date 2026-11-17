import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { Listing, type SearchParams } from "@/components/shop/Listing";

export const metadata: Metadata = { alternates: { canonical: "/boutique" }, title: "Tout le catalogue", description: "Tous nos produits : filtrez par catégorie, marque et prix." };

export default async function BoutiquePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <Listing title={t("Tout le catalogue")} breadcrumb={[{ label: t("Catalogue") }]} basePath="/boutique" searchParams={await searchParams} />;
}
