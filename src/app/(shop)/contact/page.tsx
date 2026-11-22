import { SOCIALS, SocialIcon } from "@/components/SocialIcon";
import { ContactForm } from "@/components/shop/ContactForm";
import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { getStore } from "@/lib/store";
import { telLink, whatsappUrl } from "@/lib/format";
import { WhatsAppIcon } from "@/components/Icon";
import { Breadcrumb } from "@/components/shop/Listing";
import { StoreMap } from "@/components/shop/StoreMap";
import { MapPlaceholder } from "@/components/shop/MapPlaceholder";

export const metadata: Metadata = { alternates: { canonical: "/contact" }, title: "Contact et magasin" };

export default async function ContactPage() {
  const { contact, identity, demoMode } = await getStore();
  return (
    <div className="container-x pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t("Contact") }]} />
      <h1 className="text-[28px] font-bold tracking-[-0.01em] md:text-[40px]">{t("Contact et magasin")}</h1>
      <p className="mt-2 max-w-xl text-muted">Une question avant d&apos;acheter, un suivi de commande, un conseil ? L&apos;équipe {identity.name} vous répond.</p>

      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(
          <a href={whatsappUrl(contact.whatsapp, "Bonjour, j'ai une question.")} target="_blank" rel="noopener" className="group rounded-card bg-[#0D7A3E] p-6 text-white transition duration-300 hover:-translate-y-1 hover:shadow-pop">
            <WhatsAppIcon className="size-8" />
            <h2 className="mt-4 text-xl font-bold">WhatsApp</h2>
            <p className="mt-1 text-sm text-white">{t("Le moyen le plus rapide pour nous joindre.")}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold">
              Démarrer la conversation <ArrowUpRight className="size-4 transition-transform group-hover:rotate-45" />
            </span>
          </a>
        )}
        {contact.phone ? (
          <a href={telLink(contact.phone)} className="rounded-card bg-surface p-6 transition duration-300 hover:-translate-y-1 hover:shadow-pop">
            <Phone className="size-7 text-accent" strokeWidth={1.6} />
            <h2 className="mt-4 text-xl font-bold">{t("Téléphone")}</h2>
            <p className="tabular mt-1 text-lg font-semibold" dir="ltr">{contact.phone}</p>
            <p className="mt-1 text-sm text-muted">{t("Pendant les horaires d'ouverture.")}</p>
          </a>
        ) : demoMode && (
          <div className="rounded-card bg-surface p-6">
            <Phone className="size-7 text-accent" strokeWidth={1.6} />
            <h2 className="mt-4 text-xl font-bold">{t("Téléphone")}</h2>
            <p className="mt-1 text-lg font-semibold text-muted">{t("Votre numéro")}</p>
            <p className="mt-1 text-sm text-muted">{t("Pendant les horaires d'ouverture.")}</p>
          </div>
        )}
        {contact.email && (
          <a href={`mailto:${contact.email}`} className="rounded-card bg-surface p-6 transition duration-300 hover:-translate-y-1 hover:shadow-pop">
            <Mail className="size-7 text-accent" strokeWidth={1.6} />
            <h2 className="mt-4 text-xl font-bold">{t("E-mail")}</h2>
            <p className="mt-1 break-all font-semibold">{contact.email}</p>
          </a>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-card bg-white shadow-soft p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <MapPin className="size-5 text-accent" /> {t("Adresse")}
          </h2>
          {(contact.address || demoMode) && <p className="mt-2 text-muted">{contact.address || t("Adresse de votre magasin")}</p>}
          {!contact.mapsUrl && demoMode && <p className="mt-4 text-sm text-muted">{t("Ajoutez votre lien Google Maps dans Paramètres.")}</p>}
          {contact.mapsUrl && (
            <a href={contact.mapsUrl} target="_blank" rel="noopener" className="mt-4 inline-flex h-11 items-center gap-2 rounded-btn bg-ink px-5 text-sm font-semibold text-white transition hover:bg-accent">
              Itinéraire Google Maps <ArrowUpRight className="size-4" />
            </a>
          )}
        </div>
        {contact.hours.length > 0 && <div className="rounded-card bg-white shadow-soft p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Clock className="size-5 text-accent" /> {t("Horaires")}
          </h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {contact.hours.map((h) => (
              <li key={h.days} className="flex justify-between gap-4 py-2.5">
                <span className="text-muted">{h.days}</span>
                <span className="font-semibold">{h.time}</span>
              </li>
            ))}
          </ul>
        </div>}
      </div>
      {SOCIALS.some((x) => contact.social?.[x.key]) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-card bg-white p-5 shadow-soft">
          <span className="me-2 font-bold">{t("Suivez-nous")}</span>
          {SOCIALS.filter((x) => contact.social?.[x.key]).map((x) => (
            <a key={x.key} href={contact.social![x.key]} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold transition hover:bg-accent hover:text-on-accent">
              <SocialIcon name={x.key} className="size-[18px]" /> {x.label}
            </a>
          ))}
        </div>
      )}
      <section className="mt-4 rounded-card bg-white p-6 shadow-soft md:p-8">
        <h2 className="text-xl font-bold">{t("Écrivez-nous")}</h2>
        <p className="mb-5 mt-1 text-sm text-muted">{t("Une question sur un produit, sa disponibilité, la garantie ? Laissez-nous un message : nous vous répondons par téléphone, WhatsApp ou e-mail.")}</p>
        <ContactForm />
      </section>
      {contact.mapsQuery ? (
        <div className="mt-4 overflow-hidden rounded-card bg-white shadow-soft">
          <StoreMap query={contact.mapsQuery} name={identity.name} className="h-[340px] md:h-[440px]" />
        </div>
      ) : demoMode && (
        <div className="mt-4 overflow-hidden rounded-card bg-surface shadow-soft">
          <MapPlaceholder className="h-[300px] md:h-[380px]" />
        </div>
      )}
    </div>
  );
}
