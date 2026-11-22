import { effectivePrice, getCatalog, getPopularSlugs, toCard } from "@/lib/catalog";
import { getStore } from "@/lib/store";
import { getHomeLayout, type SectionId } from "@/lib/studio";
import { formatPrice } from "@/lib/format";
import { HeroShowcase } from "@/components/home/HeroShowcase";
import heroSpots from "@/components/home/hero-spots.json";
import { getLang, t } from "@/lib/i18n";
import { FeaturedTabs } from "@/components/home/FeaturedTabs";
import { BrandGrid, CategoryGrid, ProductRail, Reassurance, Reviews, SectionTitle, SideTiles, StoreSection, StoreTeaser } from "@/components/home/Sections";

export default async function HomePage() {
  await getLang();
  const [store, { products, categories, brands }, popularSlugs, { layout }] = await Promise.all([getStore(), getCatalog(), getPopularSlugs(), getHomeLayout()]);
  const { home } = store;
  const banner = layout.banner;
  const heroImage = banner.image || home.scenes?.hero || "/brand/scenes/hero.webp";
  // Points cliquables de la bannière : seulement avec le visuel d'origine, et pour les produits encore au catalogue
  const heroLinks = heroImage !== "/brand/scenes/hero.webp"
    ? undefined
    : { width: heroSpots.width, height: heroSpots.height, spots: heroSpots.spots.flatMap((s) => products.filter((p) => p.slug === s.slug).map((p) => ({ ...s, name: p.name, price: effectivePrice(p) }))) };


  // Chaque section puise d'abord dans les produits que les précédentes n'ont pas déjà montrés ;
  // si cela la viderait (ordre changé dans le Studio), elle garde sa liste complète plutôt que de disparaître
  const used = new Set<string>();
  const take = (list: typeof products, n: number, min = 3) => {
    let out = list.filter((p) => !used.has(p.slug)).slice(0, n);
    if (out.length < min) out = list.length >= min ? list.slice(0, n) : [];
    out.forEach((p) => used.add(p.slug));
    return out;
  };

  const visible = layout.sections.filter((x) => x.visible);
  const titleOf = (id: SectionId, fallback: string) => layout.sections.find((x) => x.id === id)?.title || fallback;
  // Listes calculées dans l'ordre choisi dans le Studio : une section ne répète pas les produits d'une section placée avant elle
  const lists: Partial<Record<SectionId, typeof products>> = {};
  const featured = products.filter((p) => p.featured);
  const compute: Partial<Record<SectionId, () => typeof products>> = {
    selection: () => take(featured.length >= 5 ? featured : products, 10),
    promos: () => take(products.filter((p) => effectivePrice(p) < p.price && p.stock > 0).sort((a, b) => effectivePrice(a) / a.price - effectivePrice(b) / b.price), 12),
    popular: () => take(popularSlugs.flatMap((s) => products.filter((p) => p.slug === s && p.stock > 0)), 12, 4),
    newest: () => take([...products].filter((p) => p.stock > 0).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id), 10),
    budget: () => take(products.filter((p) => effectivePrice(p) > 0 && effectivePrice(p) <= home.budgetMax && p.stock > 0).sort((a, b) => effectivePrice(a) - effectivePrice(b)), 12),
  };
  for (const x of visible) if (compute[x.id]) lists[x.id] = compute[x.id]!();
  const selection = lists.selection ?? [];
  const tabs = [
    { key: "all", label: t("À la une"), products: selection.map(toCard) },
    ...categories
      .map((c) => ({ key: c.slug, label: t(c.name), products: products.filter((p) => p.category === c.slug).slice(0, 10).map(toCard) }))
      .filter((t) => t.products.length >= 5)
      .slice(0, 4),
  ];
  const usedBrands = brands.filter((b) => products.some((p) => p.brand === b.slug));

  const [lat, lng] = store.contact.mapsQuery.split(",").map(Number);
  const storeLd = {
    "@context": "https://schema.org",
    "@type": "ElectronicsStore",
    name: store.identity.name,
    url: `https://${store.domain}`,
    telephone: store.contact.phone || undefined,
    image: store.identity.logoLight ? `https://${store.domain}${store.identity.logoLight}` : undefined,
    address: store.contact.address ? { "@type": "PostalAddress", streetAddress: store.contact.address, addressCountry: "MA" } : undefined,
    geo: Number.isFinite(lat) && Number.isFinite(lng) ? { "@type": "GeoCoordinates", latitude: lat, longitude: lng } : undefined,
    hasMap: store.contact.mapsUrl || undefined,
    currenciesAccepted: "MAD",
    paymentAccepted: store.commerce.cashOnDelivery ? "Cash" : undefined,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(storeLd).replace(/</g, "\\u003c") }} />
      <h1 className="sr-only">
        {store.identity.name} : {store.identity.tagline}
      </h1>
      <div className={`md:mx-auto md:max-w-[1320px] md:px-7 md:pt-5 ${banner.sideTiles ? "lg:grid lg:grid-cols-[1fr_340px] lg:gap-4" : ""}`}>
        <HeroShowcase
          title={banner.title || t(store.identity.tagline)}
          text={banner.text || t(home.messages[0] ?? "")}
          image={heroImage}
          spots={heroLinks}
          ctaLabel={banner.ctaLabel || t("Voir le catalogue")}
          ctaHref={banner.ctaHref || "/boutique"}
        />
        {banner.sideTiles && <SideTiles store={store} />}
      </div>
      {products.length === 0 && <p className="container-x mt-10 text-center text-muted">{t("Le catalogue est en cours de préparation. Revenez bientôt, ou contactez le magasin.")}</p>}
      {visible.map(({ id }) => {
        switch (id) {
          case "categories":
            return <CategoryGrid key={id} categories={categories} products={products} />;
          case "selection":
            return products.length ? (
              <section key={id} className="container-x mt-12 md:mt-16">
                <div className="mb-3 flex md:mb-4">
                  <SectionTitle title={titleOf(id, t("Notre sélection"))} href="/boutique" />
                </div>
                <FeaturedTabs tabs={tabs} />
              </section>
            ) : null;
          case "promos":
            return <ProductRail key={id} title={titleOf(id, t("Promotions"))} href="/boutique?promo=1" products={lists.promos ?? []} />;
          case "popular":
            return <ProductRail key={id} title={titleOf(id, t("Les plus commandés"))} products={lists.popular ?? []} />;
          case "newest":
            return <ProductRail key={id} title={titleOf(id, t("Nouveautés"))} href="/boutique?tri=nouveautes" products={lists.newest ?? []} />;
          case "budget":
            return (
              <ProductRail
                key={id}
                title={titleOf(id, t("Petits prix : moins de {price}", { price: formatPrice(home.budgetMax) })).replace("{price}", formatPrice(home.budgetMax))}
                href={`/boutique?max=${home.budgetMax}&tri=prix-asc`}
                products={lists.budget ?? []}
              />
            );
          case "brands":
            return <BrandGrid key={id} brands={usedBrands} />;
          case "reviews":
            return <Reviews key={id} store={store} />;
          case "reassurance":
            return <Reassurance key={id} items={store.reassurance} />;
          case "storeTeaser":
            return <StoreTeaser key={id} store={store} />;
          case "store":
            return <StoreSection key={id} store={store} />;
        }
      })}
    </>
  );
}
