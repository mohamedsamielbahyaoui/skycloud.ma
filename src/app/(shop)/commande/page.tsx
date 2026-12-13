import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { ArrowLeft } from "lucide-react";
import { getCustomer } from "@/lib/customer";
import { getLang, t } from "@/lib/i18n";
import { CheckoutForm } from "@/components/shop/CheckoutForm";

export const metadata: Metadata = { title: "Commande", robots: { index: false }, alternates: { canonical: null } };

export default async function Page() {
  await getLang();
  const me = await getCustomer();
  return (
    <div className="pb-2">
      <div className="container-x max-w-[1120px] pt-4 md:pt-8">
        <div className="flex items-center gap-3">
          <Link href="/panier" aria-label={t("Retour au panier")} className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-white transition-colors hover:border-ink">
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-[22px] font-bold leading-tight tracking-[-0.01em] md:text-[30px]">{t("Finaliser ma commande")}</h1>
            <p className="text-[13.5px] text-muted md:text-[15px]">{t("Livraison à domicile, paiement à la réception.")}</p>
          </div>
        </div>
        <CheckoutForm account={me ? { name: me.name, phone: me.phone, email: me.email, city: me.city, address: me.address } : null} />
      </div>
    </div>
  );
}
