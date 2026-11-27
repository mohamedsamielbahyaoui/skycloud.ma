import { SOCIALS, SocialIcon } from "../SocialIcon";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Banknote, Mail, MapPin, Phone, Truck } from "lucide-react";
import { getCatalog } from "@/lib/catalog";
import type { Store } from "@/lib/store";
import { formatPrice, telLink, whatsappUrl } from "@/lib/format";
import { Logo } from "../Logo";
import { WhatsAppIcon } from "../Icon";

export async function Footer({ store }: { store: Store }) {
  const { categories } = await getCatalog();
  const { identity, contact, commerce } = store;
  return (
    <footer className="mt-16 bg-dark text-white/70 md:mt-24">
      <div className="container-x grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.1fr] lg:py-16">
        <div>
          <Logo name={identity.name} src={identity.logoDark} onDark className="h-12" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">{t(identity.tagline)}.</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {contact.phone ? (
              <li>
                <a href={telLink(contact.phone)} className="flex items-center gap-2.5 font-semibold text-white transition hover:text-highlight">
                  <Phone className="size-4" /> <span dir="ltr">{contact.phone}</span>
                </a>
              </li>
            ) : store.demoMode && (
              <li className="flex items-center gap-2.5 text-white/50">
                <Phone className="size-4" /> {t("Votre numéro")}
              </li>
            )}
            {contact.email && (
              <li>
                <a href={`mailto:${contact.email}`} className="flex items-center gap-2.5 transition hover:text-white">
                  <Mail className="size-4" /> {contact.email}
                </a>
              </li>
            )}
            {(contact.address || store.demoMode) && (
              <li className={`flex items-start gap-2.5 ${contact.address ? "" : "text-white/50"}`}>
                <MapPin className="mt-0.5 size-4 shrink-0" /> {contact.address || t("Adresse de votre magasin")}
              </li>
            )}
          </ul>
          {(
            <a href={whatsappUrl(contact.whatsapp, "Bonjour, j'ai une question.")} target="_blank" rel="noopener" className="mt-5 inline-flex h-10 items-center gap-2 rounded-btn bg-white/10 px-4 text-[13px] font-semibold text-white transition hover:bg-[#0D7A3E]">
              <WhatsAppIcon className="size-[18px]" /> {t("Écrire sur WhatsApp")}
            </a>
          )}
          {SOCIALS.some((s) => contact.social?.[s.key]) && (
            <ul className="mt-4 flex gap-2" aria-label={t("Réseaux sociaux")}>
              {SOCIALS.filter((s) => contact.social?.[s.key]).map((s) => (
                <li key={s.key}>
                  <a href={contact.social![s.key]} target="_blank" rel="noopener" aria-label={s.label} title={s.label} className="grid size-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-accent">
                    <SocialIcon name={s.key} className="size-[18px]" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <FooterCol title={t("Catégories")} links={categories.map((c) => ({ href: `/categorie/${c.slug}`, label: c.name }))} />
        <FooterCol
          title={t("Informations")}
          links={[
            { href: "/compte", label: t("Mon compte") },
            { href: "/livraison", label: t("Livraison et paiement") },
            ...(store.legal.retours.trim() ? [{ href: "/retours", label: t("Retours et garanties") }] : []),
            ...((store.home.faq ?? []).some((x) => x.q && x.a) ? [{ href: "/faq", label: t("Questions fréquentes") }] : []),
            { href: "/cgv", label: t("Conditions générales de vente") },
            { href: "/mentions-legales", label: t("Mentions légales") },
            { href: "/confidentialite", label: t("Confidentialité") },
            { href: "/contact", label: t("Contact et magasin") },
            { href: "/devis", label: t("Demander un devis") },
            { href: "/devis-cameras", label: t("Devis caméras de surveillance") },
          ]}
        />
        <div>
          <h3 className="text-[12px] font-bold uppercase tracking-[0.12em] text-white">{t("Livraison")}</h3>
          <ul className="mt-4 divide-y divide-white/10 text-sm">
            {commerce.shippingZones.map((z) => (
              <li key={z.id} className="flex items-center justify-between gap-4 py-2.5">
                <span>{z.name}</span>
                <span className="tabular font-semibold text-white">{z.fee === 0 ? t("Offerte") : formatPrice(z.fee)}</span>
              </li>
            ))}
          </ul>
          <ul className="mt-4 flex flex-wrap gap-2 text-[12px] font-medium text-white/85">
            {commerce.cashOnDelivery && (
              <li className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                <Banknote className="size-4" /> {t("Paiement à la livraison")}
              </li>
            )}
            <li className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Truck className="size-4" /> {t("Partout au Maroc")}
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-wrap items-center justify-between gap-2 py-5 text-xs text-white/50">
          <p>
            © {new Date().getFullYear()} {identity.name} — {t("Prix en dirhams marocains, toutes taxes comprises.")}
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="text-[12px] font-bold uppercase tracking-[0.12em] text-white">{title}</h3>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="link-underline pb-0.5 transition hover:text-white">
              {t(l.label)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
