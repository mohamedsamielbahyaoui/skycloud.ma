import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { Camera } from "lucide-react";
import { storeConfig } from "@config/store.config";
import { getStore } from "@/lib/store";
import { Breadcrumb } from "@/components/shop/Listing";
import { QuoteBuilder } from "@/components/shop/QuoteBuilder";

export const metadata: Metadata = { alternates: { canonical: "/devis" }, title: "Demander un devis", robots: { index: false, follow: true } };

const fmtPhone = (p: string) => {
  const d = p.replace(/\D/g, "").replace(/^212/, "0");
  return /^\d{10}$/.test(d) ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : p;
};

/** Devis téléchargeable à partir du panier (A4, impression ou PDF), avec remise par palier pour les grosses commandes. */
export default async function DevisPage() {
  const store = await getStore();
  const { identity, contact } = store;
  const biz = contact.business ?? {};
  const phones = [...new Set([contact.phone, contact.whatsapp].filter(Boolean).map(fmtPhone))];
  return (
    <div className="container-x pt-5 md:pt-7">
      <div className="print:hidden">
        <Breadcrumb items={[{ label: "Devis" }]} />
        <h1 className="text-[28px] font-bold tracking-[-0.01em] md:text-[40px]">Demander un devis</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Obtenez tout de suite un devis pour les produits de votre panier, à imprimer ou à enregistrer en PDF. Idéal pour les entreprises, les écoles et les grosses commandes.
        </p>
        <Link href="/devis-cameras" className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent-ink hover:underline">
          <Camera className="size-4" /> Un projet de caméras de surveillance ? Demandez un devis caméras
        </Link>
      </div>
      <div className="mt-7">
        <QuoteBuilder
          vendor={{
            name: biz.company || identity.name,
            tagline: identity.tagline,
            logo: identity.logoLight,
            address: contact.address,
            phones,
            email: contact.email,
            legal: [biz.ice && `ICE ${biz.ice}`, biz.rc && `RC ${biz.rc}`, biz.taxId && `IF ${biz.taxId}`].filter(Boolean).join(" · "),
            domain: store.domain,
            whatsapp: contact.whatsapp,
          }}
          validityDays={storeConfig.quotes.validityDays}
          discounts={storeConfig.quotes.discounts}
        />
      </div>
    </div>
  );
}
