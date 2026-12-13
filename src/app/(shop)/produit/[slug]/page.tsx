import { getLang, t } from "@/lib/i18n";
import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { notFound } from "next/navigation";
import { Banknote, PackageCheck, Truck, Store } from "lucide-react";
import { discountPercent, effectivePrice, getCatalog, toCard } from "@/lib/catalog";
import { getStore } from "@/lib/store";
import { productGoogleTitle } from "@/lib/seo-title";
import { formatPrice } from "@/lib/format";
import { Price } from "@/components/Price";
import { Breadcrumb } from "@/components/shop/Listing";
import { Gallery } from "@/components/shop/Gallery";
import { BuyBox } from "@/components/shop/BuyBox";
import { ProductCard } from "@/components/shop/ProductCard";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [store, { products }] = await Promise.all([getStore(), getCatalog()]);
  const p = products.find((x) => x.slug === slug);
  if (!p) return {};
  const description = (
    p.extra.seoDescription ||
    p.shortDescription ||
    p.description ||
    `${p.name} chez ${store.identity.name} : prix en dirhams, paiement à la livraison partout au Maroc.`
  ).slice(0, 320);
  return {
    title: { absolute: productGoogleTitle(p.name, store.identity.name, p.extra.seoTitle) },
    description,
    alternates: { canonical: `/produit/${slug}` },
    openGraph: { title: p.name, description, images: p.images[0] ? [{ url: p.images[0] }] : undefined },
  };
}

/** Ordre d'affichage de la fiche technique (téléphones, montres, audio, charge). */
const SPEC_ORDER = ["Type", "Format", "Écran", "Affichage", "Afficheur", "Résolution", "Luminosité maximale annoncée", "Système", "Processeur", "Modèle du processeur",
  "Mémoire vive", "Stockage", "Mémoire et stockage", "Puissance", "Puissance annoncée", "Puissance de charge annoncée", "Capacité", "Capacité annoncée",
  "Batterie", "Autonomie", "Autonomie annoncée", "Recharge", "Recharge rapide", "Recharge sans fil", "Connectivité", "Connexion", "Bluetooth", "Connectique",
  "Port", "Prise", "Réduction de bruit", "Réduction du bruit", "Microphones", "Haut-parleurs", "Audio", "Codecs", "Compatibilité", "Téléphone compatible",
  "Protection", "Indice de protection", "Résistance à l’eau", "Boîtier", "Bracelet", "Longueur", "Finition", "Finition / configuration", "Accessoire inclus", "État"];

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [store, { products, categories }] = await Promise.all([getStore(), getCatalog()]);
  const p = products.find((x) => x.slug === slug);
  if (!p) notFound();

  const cat = categories.find((c) => c.slug === p.category);
  const price = effectivePrice(p);
  const discount = discountPercent(p);
  const out = p.stock <= 0;
  const low = !out && p.stock <= (p.extra.lowStock ?? 3);
  const variants = p.variantGroup ? products.filter((x) => x.variantGroup === p.variantGroup) : [];
  const related = products.filter((x) => x.category === p.category && x.slug !== p.slug && x.variantGroup !== (p.variantGroup ?? "—")).slice(0, 5);
  // Fiche technique dans un ordre logique (la base ne conserve pas l'ordre des clés) ; la famille de processeur sert aux filtres
  const rank = (k: string) => (SPEC_ORDER.indexOf(k) + 1 || 99);
  const specs = Object.entries(p.attributes)
    .filter(([k, v]) => v && !(k === "Processeur" && p.attributes["Modèle du processeur"]))
    .sort(([a], [b]) => rank(a) - rank(b));
  const etat = p.extra.condition || p.attributes["État"];
  // Textes traduits saisis dans le back-office (sinon le français)
  const lang = await getLang();
  const loc = (fr: string, ar?: string, en?: string) => (lang === "ar" && ar ? ar : lang === "en" && en ? en : fr);
  const pName = loc(p.name, p.extra.nameAr, p.extra.nameEn);
  const pDesc = loc(p.description, p.extra.descriptionAr, p.extra.descriptionEn);
  const isNew = !etat || /^neuf/i.test(etat);
  const url = `https://${store.domain}/produit/${p.slug}`;
  const zones = store.commerce.shippingZones;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku || undefined,
    brand: p.brandName ? { "@type": "Brand", name: p.brandName } : undefined,
    description: p.shortDescription || p.description,
    image: p.images.map((i) => (i.startsWith("http") ? i : `https://${store.domain}${i}`)),
    offers: price <= 0 ? undefined : {
      "@type": "Offer",
      url,
      priceCurrency: "MAD",
      price: price.toFixed(2),
      availability: out ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      itemCondition: isNew ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
    },
  };

  // Livraison, retrait, paiement, garantie : à droite sur ordinateur, sous le premier écran sur téléphone
  const services = (className: string) => (
    <ul className={`divide-y divide-line rounded-card bg-white shadow-soft text-sm ${className}`}>
      <li className="flex gap-3.5 p-4">
        <Truck className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={1.7} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("Livraison à domicile")}</p>
          <ul className="mt-1.5 space-y-1 text-muted">
            {zones.map((z) => (
              <li key={z.id} className="flex justify-between gap-4">
                <span>
                  {z.name}
                  {z.delay && ` · ${z.delay}`}
                </span>
                <span className="tabular font-semibold text-ink">{z.fee === 0 ? t("Offerte") : formatPrice(z.fee)}</span>
              </li>
            ))}
          </ul>
        </div>
      </li>
      {store.commerce.storePickup && (
        <li className="flex gap-3.5 p-4">
          <Store className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={1.7} />
          <div>
            <p className="font-semibold">{t("Retrait en magasin gratuit")}</p>
            <p className="mt-0.5 text-muted">{store.contact.address || store.identity.name}. Paiement sur place.</p>
          </div>
        </li>
      )}
      {store.commerce.cashOnDelivery && (
        <li className="flex gap-3.5 p-4">
          <Banknote className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={1.7} />
          <div>
            <p className="font-semibold">{t("Paiement à la livraison")}</p>
            <p className="mt-0.5 text-muted">{t("Vous payez en espèces à la réception. Aucun compte à créer.")}</p>
          </div>
        </li>
      )}
      <li className="flex gap-3.5 p-4">
        <PackageCheck className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={1.7} />
        <div>
          <p className="font-semibold">{p.extra.warranty ? `${t("Garantie magasin")} : ${p.extra.warranty}` : t("Garantie magasin")}</p>
          <p className="mt-0.5 text-muted">
            {t("Service après-vente assuré par le magasin.")}
          </p>
        </div>
      </li>
    </ul>
  );

  return (
    <div className="container-x pt-3 md:pt-7">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {/* Téléphone et tablette : photos, titre, prix et boutons d'achat tiennent dans le premier écran
          (hauteur de l'écran moins l'en-tête collant de 110 px et la marge du haut) ; la photo prend la place qui reste. */}
      <div className="max-lg:flex max-lg:h-[calc(100svh-128px)] max-lg:min-h-[460px] max-lg:flex-col">
      <Breadcrumb compact items={[{ label: "Catalogue", href: "/boutique" }, ...(cat ? [{ label: cat.name, href: `/categorie/${cat.slug}` }] : []), { label: p.name }]} />

      <div className="grid gap-7 max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col max-lg:gap-3 lg:grid-cols-[1.08fr_1fr] lg:gap-x-14 lg:gap-y-6">
        <div className="max-lg:min-h-[150px] max-lg:flex-1 lg:sticky lg:top-[150px] lg:row-span-2 lg:self-start">
          <Gallery
            images={p.images}
            name={p.name}
            badge={discount > 0 ? <span className="rounded bg-danger px-2 py-1 text-sm font-bold text-white">-{discount} %</span> : undefined}
          />
        </div>

        <div className="max-lg:shrink-0 lg:col-start-2">
          {p.brandName && (
            <Link
              href={`/boutique?marque=${p.brand}`}
              title={t("Tous les produits {brand}", { brand: p.brandName })}
              className="inline-flex h-7 items-center text-[12px] font-semibold uppercase tracking-wide text-accent-ink transition hover:opacity-75 hover:underline lg:h-9 lg:text-[13px]"
            >
              {p.brandLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.brandLogo} alt={p.brandName} className="h-[22px] w-auto max-w-[140px] object-contain object-left lg:h-7 lg:max-w-[170px]" />
              ) : (
                p.brandName
              )}
            </Link>
          )}
          <h1 className="mt-0.5 line-clamp-2 text-[20px] font-bold leading-[1.15] tracking-[-0.01em] md:text-[28px] lg:mt-2 lg:line-clamp-none lg:text-[36px] lg:leading-[1.12]">{pName}</h1>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-muted lg:mt-2">
            {p.sku && (
              <span>
                {t("Réf.")} <span className="tabular text-ink/80">{p.sku}</span>
              </span>
            )}
            {etat && (
              <span>
                {t("État :")} <span className="text-ink/80">{etat}</span>
              </span>
            )}
            {p.extra.warranty && (
              <span>
                {t("Garantie :")} <span className="text-ink/80">{p.extra.warranty}</span>
              </span>
            )}
            {p.extra.manufacturerRef && (
              <span>
                {t("Réf. fabricant :")} <span className="tabular text-ink/80">{p.extra.manufacturerRef}</span>
              </span>
            )}
          </p>
          {/* Téléphone : prix et stock sur la même ligne ; ordinateur : l'un sous l'autre, comme avant */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 lg:mt-6 lg:block">
            <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
              <Price value={price} size="xl" className={discount > 0 ? "text-danger" : ""} />
              {discount > 0 && <span className="tabular pb-1.5 text-lg text-muted line-through">{formatPrice(p.price)}</span>}
              {price > 0 && <span className="pb-2 text-xs text-muted">TTC</span>}
            </div>
            <p className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold lg:mt-3 ${out ? "bg-surface text-muted" : low ? "bg-accent-soft text-accent-ink" : "bg-emerald-50 text-success"}`}>
              <span className={`size-2 rounded-full ${out ? "bg-muted" : low ? "bg-accent" : "bg-success"}`} />
              {out ? t("Rupture de stock") : low ? t("Plus que {n} en stock", { n: p.stock }) : t("En stock")}
            </p>
          </div>

          {variants.length > 1 && (
            <div className="mt-3 lg:mt-6">
              <p className="text-[13px] font-semibold">
                {t("Version :")} <span className="font-normal text-muted">{p.variantLabel}</span>
              </p>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {variants.map((v) => (
                  <li key={v.slug}>
                    <Link
                      href={`/produit/${v.slug}`}
                      scroll={false}
                      aria-current={v.slug === p.slug}
                      className={`flex h-11 items-center rounded-btn px-4 text-sm font-semibold transition ${
                        v.slug === p.slug ? "bg-ink text-white" : v.stock <= 0 ? "border border-dashed border-line text-muted line-through" : "border border-line hover:border-ink"
                      }`}
                    >
                      {v.variantLabel}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-3 lg:mt-7">
            <BuyBox slug={p.slug} name={p.name} price={price} image={p.images[0] ?? null} stock={p.stock} url={url} />
          </div>

        </div>
        {services("hidden lg:col-start-2 lg:block")}
      </div>
      </div>
      {services("mt-6 lg:hidden")}

      {(pDesc || specs.length > 0) && (
        <div className="mt-10 grid gap-10 border-t border-line pt-8 md:mt-14 md:pt-10 lg:grid-cols-[1.08fr_1fr] lg:gap-14">
          {pDesc && (
            <section>
              <h2 className="text-[22px] font-bold tracking-[-0.01em] md:text-[28px]">{t("Description")}</h2>
              <div className="mt-4 space-y-3 text-[15px] leading-[1.75] text-ink/80">
                {pDesc.split(/\n+/).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </section>
          )}
          {specs.length > 0 && (
            <section>
              <h2 className="text-[22px] font-bold tracking-[-0.01em] md:text-[28px]">{t("Caractéristiques")}</h2>
              <dl className="mt-4 overflow-hidden rounded-card bg-white shadow-soft text-sm">
                {specs.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[42%_1fr] odd:bg-surface/70">
                    <dt className="px-4 py-3 text-muted">{k}</dt>
                    <dd className="px-4 py-3 font-medium">{v}</dd>
                  </div>
                ))}
                {p.sku && (
                  <div className="grid grid-cols-[42%_1fr] odd:bg-surface/70">
                    <dt className="px-4 py-3 text-muted">{t("Référence")}</dt>
                    <dd className="px-4 py-3 font-medium">{p.sku}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}
        </div>
      )}

      {related.length > 0 && (
        <div className="mt-10 md:mt-14">
          <h2 className="mb-5 text-[22px] font-bold tracking-[-0.01em] md:mb-7 md:text-[28px]">{t("Dans la même catégorie")}</h2>
          <ul className="rail -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-5">
            {related.map((r) => (
              <li key={r.slug} className="w-[47%] shrink-0 sm:w-[31%] md:w-auto">
                <ProductCard product={toCard(r)} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
