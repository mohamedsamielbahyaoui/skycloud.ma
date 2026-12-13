import type { Metadata } from "next";
import { getCustomer } from "@/lib/customer";
import { getLang, t } from "@/lib/i18n";
import { Breadcrumb } from "@/components/shop/Listing";
import { SessionOrders } from "@/components/shop/SessionOrders";

export const metadata: Metadata = { title: "Mes commandes", robots: { index: false }, alternates: { canonical: null } };

/** Commandes passées pendant la visite en cours (avec ou sans compte). */
export default async function SessionOrdersPage() {
  await getLang();
  const me = await getCustomer();
  return (
    <div className="container-x max-w-[760px] pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t("Mes commandes") }]} />
      <h1 className="text-[26px] font-bold tracking-[-0.015em] md:text-[34px]">{t("Mes commandes")}</h1>
      <p className="mt-1.5 text-[14.5px] text-muted">
        {me ? t("Les commandes passées pendant cette visite. Toutes vos commandes sont aussi dans votre compte.") : t("Les commandes passées pendant cette visite, avec leur suivi.")}
      </p>
      <SessionOrders loggedIn={!!me} />
    </div>
  );
}
