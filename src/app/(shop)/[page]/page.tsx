import { getLang, t } from "@/lib/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { Breadcrumb } from "@/components/shop/Listing";

/** Pages d'information : le texte se modifie dans le back-office (Paramètres → Textes légaux). */
const PAGES: Record<string, { title: string; key: "livraison" | "retours" | "cgv" | "mentions" | "confidentialite"; description: (name: string) => string }> = {
  livraison: {
    title: "Livraison et paiement",
    key: "livraison",
    description: (n) => `Zones, délais et frais de livraison ${n} partout au Maroc. Paiement en espèces à la livraison, retrait gratuit en magasin.`,
  },
  cgv: {
    title: "Conditions générales de vente",
    key: "cgv",
    description: (n) => `Conditions générales de vente ${n} : commande, prix en dirhams, livraison, paiement à la livraison et service après-vente.`,
  },
  "mentions-legales": {
    title: "Mentions légales",
    key: "mentions",
    description: (n) => `Mentions légales du site ${n} : éditeur du site, contact et propriété des contenus.`,
  },
  confidentialite: {
    title: "Confidentialité",
    key: "confidentialite",
    description: (n) => `Comment ${n} utilise et protège vos données personnelles lors d'une commande, d'une demande de devis ou d'un message.`,
  },
};

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).page;
  const def = PAGES[slug];
  if (!def) return {};
  const store = await getStore();
  return {
    title: def.title,
    description: def.description(store.identity.name),
    alternates: { canonical: `/${slug}` },
    // Pages légales : utiles aux clients, sans intérêt dans les résultats Google
    robots: slug === "livraison" ? undefined : { index: false, follow: true },
  };
}

/** Texte simple : une ligne courte suivie d'un paragraphe devient un intertitre. */
function Prose({ text: raw, vars }: { text: string; vars: Record<string, string> }) {
  const text = raw.replace(/\{(nom|adresse|telephone)\}/g, (_, k: string) => vars[k] || "");
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-7">
      {blocks.map((b, i) => {
        const [first, ...rest] = b.split("\n");
        const isHeading = rest.length > 0 && first.length <= 60;
        return (
          <section key={i}>
            {isHeading && <h2 className="text-lg font-bold md:text-xl">{first}</h2>}
            <p className="mt-2 whitespace-pre-line text-[15px] leading-[1.75] text-ink/80">{isHeading ? rest.join("\n") : b}</p>
          </section>
        );
      })}
    </div>
  );
}

export default async function InfoPage({ params }: Props) {
  const { page } = await params;
  const def = PAGES[page];
  if (!def) notFound();
  const [store, lang] = await Promise.all([getStore(), getLang()]);
  // Texte dans la langue du visiteur, sinon le français
  const text = (lang !== "fr" && store.legal[lang]?.[def.key]) || store.legal[def.key];
  if (!text.trim()) notFound(); // texte vidé dans Paramètres → page masquée
  return (
    <div className="container-x max-w-3xl pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t(def.title) }]} />
      <h1 className="text-[26px] font-bold tracking-[-0.01em] md:text-[34px]">{t(def.title)}</h1>
      {page === "livraison" && (
        <table className="mt-7 w-full overflow-hidden rounded-card bg-white shadow-soft text-sm">
          <thead className="bg-surface text-start text-[12px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-bold">{t("Zone")}</th>
              <th className="px-4 py-3 font-bold">{t("Délai")}</th>
              <th className="px-4 py-3 text-end font-bold">{t("Frais")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {store.commerce.shippingZones.map((z) => (
              <tr key={z.id}>
                <td className="px-4 py-3 font-semibold">{z.name}</td>
                <td className="px-4 py-3 text-muted">{z.delay || "Confirmé par téléphone"}</td>
                <td className="tabular px-4 py-3 text-end font-semibold">
                  {z.fee === 0 ? t("Offerte") : formatPrice(z.fee)}
                  {z.freeAbove != null && <span className="block text-xs font-normal text-muted">Offerte dès {formatPrice(z.freeAbove)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-8">
        <Prose text={text} vars={{ nom: store.identity.name, adresse: store.contact.address, telephone: store.contact.phone }} />
      </div>
    </div>
  );
}
