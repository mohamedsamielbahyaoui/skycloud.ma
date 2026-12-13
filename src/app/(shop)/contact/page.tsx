import { SOCIALS, SocialIcon } from "@/components/SocialIcon";
import { ContactForm } from "@/components/shop/ContactForm";
import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { getStore } from "@/lib/store";
import { parseAddress } from "@/lib/local-seo";
import { telLink, whatsappUrl } from "@/lib/format";
import { WhatsAppIcon } from "@/components/Icon";
import { Breadcrumb } from "@/components/shop/Listing";
import { StoreMap } from "@/components/shop/StoreMap";

export async function generateMetadata(): Promise<Metadata> {
  const { identity, contact, commerce, seo } = await getStore();
  const where = contact.address ? `, ${contact.address}` : "";
  const city = parseAddress(contact.address).city;
  // Ville voisine la plus connue (Rabat…) : beaucoup cherchent « magasin informatique Rabat »
  const near = (seo.areaServed ?? []).filter((c) => c !== city);
  return {
    title: city ? `Magasin informatique à ${city} — Contact` : "Contact et magasin",
    description: `Contactez ${identity.name}${where}${near.length ? `, près de ${near.join(" et ")}` : ""} : téléphone, WhatsApp, e-mail, horaires et plan d'accès.${commerce.storePickup ? " Retrait gratuit des commandes en magasin." : ""}`,
    alternates: { canonical: "/contact" },
  };
}

export default async function ContactPage() {
  const { contact, identity } = await getStore();
  const city = parseAddress(contact.address).city;
  const socials = SOCIALS.filter((x) => contact.social?.[x.key]);
  const hasMap = !!(contact.mapsQuery || contact.mapsPlace);
  return (
    <div className="container-x pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t("Contact") }]} />
      <h1 className="text-[28px] font-bold tracking-[-0.01em] md:text-[36px]">{t("Contact et magasin")}{city ? ` — ${city}` : ""}</h1>
      <p className="mt-1.5 max-w-xl text-muted">Une question avant d&apos;acheter, un suivi de commande, un conseil ? L&apos;équipe {identity.name} vous répond.</p>

      {/* Coordonnées à gauche, carte du magasin à droite : tout l'essentiel visible sans défiler */}
      <div className={`mt-6 grid gap-4 ${hasMap ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : ""}`}>
        <div className="flex flex-col gap-3">
          <a
            href={whatsappUrl(contact.whatsapp, "Bonjour, j'ai une question.")}
            target="_blank"
            rel="noopener"
            className="group flex items-center gap-4 rounded-card bg-[#0D7A3E] p-5 text-white transition duration-300 hover:-translate-y-0.5 hover:shadow-pop"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15">
              <WhatsAppIcon className="size-7" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold leading-tight">WhatsApp</span>
              <span className="mt-0.5 block text-sm text-white/90">{t("Le moyen le plus rapide pour nous joindre.")}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-2 text-[13px] font-bold text-[#0D7A3E]">
              {t("Écrire")} <ArrowUpRight className="size-4 transition-transform group-hover:rotate-45" />
            </span>
          </a>

          {(contact.phone || contact.email) && (
            <div className={`grid gap-3 ${contact.phone && contact.email ? "sm:grid-cols-2" : ""}`}>
              {contact.phone && (
                <a href={telLink(contact.phone)} className="flex items-center gap-3.5 rounded-card bg-surface p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-pop">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-accent shadow-soft">
                    <Phone className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] text-muted">{t("Téléphone")}</span>
                    <span className="tabular block text-[17px] font-bold" dir="ltr">
                      {contact.phone}
                    </span>
                  </span>
                </a>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="flex items-center gap-3.5 rounded-card bg-surface p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-pop">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-accent shadow-soft">
                    <Mail className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] text-muted">{t("E-mail")}</span>
                    <span className="block break-all text-[15px] font-bold">{contact.email}</span>
                  </span>
                </a>
              )}
            </div>
          )}

          <div className="flex-1 rounded-card bg-white p-5 shadow-soft">
            {contact.address && (
              <>
                <h2 className="flex items-center gap-2 text-[17px] font-bold">
                  <MapPin className="size-5 text-accent" /> {t("Adresse")}
                </h2>
                <p className="mt-1.5 text-muted">{contact.address}</p>
              </>
            )}
            {contact.mapsUrl && (
              <a href={contact.mapsUrl} target="_blank" rel="noopener" className="mt-4 inline-flex h-11 items-center gap-2 rounded-btn bg-ink px-5 text-sm font-semibold text-white transition hover:bg-accent">
                {t("Itinéraire Google Maps")} <ArrowUpRight className="size-4" />
              </a>
            )}
            {contact.hours.length > 0 && (
              <div className={contact.address || contact.mapsUrl ? "mt-5 border-t border-line pt-4" : ""}>
                <h2 className="flex items-center gap-2 text-[17px] font-bold">
                  <Clock className="size-5 text-accent" /> {t("Horaires")}
                </h2>
                <ul className="mt-1.5 text-sm">
                  {contact.hours.map((h) => (
                    <li key={h.days} className="flex justify-between gap-4 py-1.5">
                      <span className="text-muted">{t(h.days)}</span>
                      <span className="font-semibold">{t(h.time)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {socials.length > 0 && (
              <div className={`flex flex-wrap items-center gap-2 ${contact.address || contact.mapsUrl || contact.hours.length ? "mt-5 border-t border-line pt-4" : ""}`}>
                <span className="me-1 text-sm font-bold">{t("Suivez-nous")}</span>
                {socials.map((x) => (
                  <a key={x.key} href={contact.social![x.key]} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-2 rounded-full bg-surface px-3.5 text-[13px] font-semibold transition hover:bg-accent hover:text-on-accent">
                    <SocialIcon name={x.key} className="size-[17px]" /> {x.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {hasMap && (
          <div className="relative min-h-[300px] overflow-hidden rounded-card bg-surface shadow-soft sm:min-h-[360px] lg:min-h-[440px]">
            <StoreMap query={contact.mapsQuery} place={contact.mapsPlace} name={identity.name} className="absolute inset-0 h-full" />
          </div>
        )}
      </div>

      <section className="mt-4 rounded-card bg-white p-6 shadow-soft md:p-8">
        <h2 className="text-xl font-bold">{t("Écrivez-nous")}</h2>
        <p className="mb-5 mt-1 text-sm text-muted">{t("Une question sur un produit, sa disponibilité, la garantie ? Laissez-nous un message : nous vous répondons par téléphone, WhatsApp ou e-mail.")}</p>
        <ContactForm />
      </section>
    </div>
  );
}
