import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/shop/Listing";
import { CartPage } from "@/components/shop/CartPage";

export const metadata: Metadata = { title: "Mon panier", robots: { index: false }, alternates: { canonical: null } };

export default function Page() {
  return (
    <div className="container-x pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t("Panier") }]} />
      <h1 className="text-[28px] font-bold tracking-[-0.01em] md:text-[40px]">{t("Mon panier")}</h1>
      <CartPage />
    </div>
  );
}
