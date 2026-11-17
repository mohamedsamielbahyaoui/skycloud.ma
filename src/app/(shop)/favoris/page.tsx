import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/shop/Listing";
import { FavoritesList } from "@/components/shop/FavoritesList";

export const metadata: Metadata = { title: "Mes favoris", robots: { index: false }, alternates: { canonical: null } };

export default function Page() {
  return (
    <div className="container-x pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t("Favoris") }]} />
      <h1 className="text-[26px] font-bold tracking-[-0.01em] md:text-[34px]">{t("Mes favoris")}</h1>
      <FavoritesList />
    </div>
  );
}
