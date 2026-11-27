import type { Metadata } from "next";
import { Camera, Moon, ShieldCheck, Smartphone } from "lucide-react";
import { getStore } from "@/lib/store";
import { telLink, whatsappUrl } from "@/lib/format";
import { WhatsAppIcon } from "@/components/Icon";
import { Breadcrumb } from "@/components/shop/Listing";
import { CameraQuoteForm } from "@/components/shop/CameraQuoteForm";

export const metadata: Metadata = {
  alternates: { canonical: "/devis-cameras" },
  title: "Devis caméras de surveillance",
  description: "Demandez un devis gratuit pour vos caméras de surveillance : maison, magasin, entreprise. Vente et installation.",
};

/** Demande de devis pour un projet de caméras de surveillance : la demande arrive dans le back-office (Messages). */
export default async function DevisCamerasPage() {
  const { contact, identity } = await getStore();
  return (
    <div className="container-x pt-5 md:pt-7">
      <Breadcrumb items={[{ label: "Devis caméras" }]} />
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <h1 className="flex items-center gap-3 text-[28px] font-bold tracking-[-0.01em] md:text-[40px]">
            <Camera className="size-8 text-accent md:size-10" strokeWidth={1.6} /> Devis caméras de surveillance
          </h1>
          <p className="mt-2 max-w-2xl text-muted">
            Maison, magasin ou entreprise : décrivez votre besoin en quelques clics. {identity.name} vous rappelle avec un devis gratuit et sans engagement.
          </p>
          <div className="mt-7 rounded-card bg-white p-6 shadow-soft md:p-8">
            <CameraQuoteForm />
          </div>
        </div>
        <aside className="space-y-4 lg:pt-24">
          <div className="rounded-card bg-surface p-6">
            <h2 className="text-lg font-bold">Pourquoi nous ?</h2>
            <ul className="mt-4 space-y-4 text-[14.5px]">
              <li className="flex gap-3">
                <ShieldCheck className="size-6 shrink-0 text-accent" strokeWidth={1.6} /> Conseil adapté à votre lieu et à votre budget
              </li>
              <li className="flex gap-3">
                <Smartphone className="size-6 shrink-0 text-accent" strokeWidth={1.6} /> Vos caméras visibles en direct sur votre téléphone
              </li>
              <li className="flex gap-3">
                <Moon className="size-6 shrink-0 text-accent" strokeWidth={1.6} /> Vision de nuit et enregistrement continu
              </li>
            </ul>
          </div>
          {contact.whatsapp && (
            <a
              href={whatsappUrl(contact.whatsapp, "Bonjour, je voudrais un devis pour des caméras de surveillance.")}
              target="_blank"
              rel="noopener"
              className="flex items-center gap-3 rounded-card bg-[#0D7A3E] p-5 font-semibold text-white transition hover:-translate-y-0.5 hover:shadow-pop"
            >
              <WhatsAppIcon className="size-7" /> Plus rapide : écrivez-nous sur WhatsApp
            </a>
          )}
          {contact.phone && (
            <a href={telLink(contact.phone)} className="block rounded-card bg-surface p-5 text-[14.5px] transition hover:-translate-y-0.5 hover:shadow-pop">
              Ou appelez-nous : <span className="tabular font-bold" dir="ltr">{contact.phone}</span>
            </a>
          )}
        </aside>
      </div>
    </div>
  );
}
