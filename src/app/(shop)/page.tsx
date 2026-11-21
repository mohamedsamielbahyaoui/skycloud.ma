import { effectivePrice, getCatalog, getPopularSlugs, toCard } from "@/lib/catalog";
import { getStore } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { HeroShowcase } from "@/components/home/HeroShowcase";
import heroSpots from "@/components/home/hero-spots.json";
import { getLang, t } from "@/lib/i18n";
import { FeaturedTabs } from "@/components/home/FeaturedTabs";
import { BrandGrid, CategoryGrid, ProductRail, Reassurance, Reviews, SectionTitle, SideTiles, StoreSection, StoreTeaser } from "@/components/home/Sections";

export default async function HomePage() {
  await getLang();
  const [store, { products, categories, brands }, popularSlugs] = await Promise.all([getStore(), getCatalog(), getPopularSlugs()]);
  const { home } = store;
  // Points cliquables de la bannière : seulement avec le visuel d'origine, et pour les produits encore au catalogue
  const heroLinks = home.scenes?.hero
    ? undefined
    : { width: heroSpots.width, height: heroSpots.height, spots: heroSpots.spots.flatMap((s) => products.filter((p) => p.slug === s.slug).map((p) => ({ ...s, name: p.name, price: effectivePrice(p) }))) };


  // Chaque section puise dans les produits que les précédentes n'ont pas déjà montrés
  const used = new Set<string>();
  const take = (list: typeof products, n: number, min = 3) => {
    const out = list.filter((p) => !used.has(p.slug)).slice(0, n);
    if (out.length < min) return [];
    out.forEach((p) => used.add(p.slug));
    return out;
  };

  const featured = products.filter((p) => p.featured);
  const selection = take(featured.length >= 5 ? featured : products, 10);
  const tabs = [
    { key: "all", label: t("À la une"), products: selection.map(toCard) },
    ...categories
      .map((c) => ({ key: c.slug, label: t(c.name), products: products.filter((p) => p.category === c.slug).slice(0, 10).map(toCard) }))
      .filter((t) => t.products.length >= 5)
      .slice(0, 4),
  ];
  const promos = take(
    products.filter((p) => effectivePrice(p) < p.price && p.stock > 0).sort((a, b) => effectivePrice(a) / a.price - effectivePrice(b) / b.price),
    12,
  );
  const popular = take(popularSlugs.flatMap((s) => products.filter((p) => p.slug === s && p.stock > 0)), 12, 4);
  const newest = take([...products].filter((p) => p.stock > 0).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id), 10);
  const budget = take(
    products.filter((p) => effectivePrice(p) <= home.budgetMax && p.stock > 0).sort((a, b) => effectivePrice(a) - effectivePrice(b)),
    12,
  );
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
      <div className="md:mx-auto md:max-w-[1320px] md:px-7 md:pt-5 lg:grid lg:grid-cols-[1fr_340px] lg:gap-4">
        <HeroShowcase title={t(store.identity.tagline)} text={t(home.messages[0] ?? "")} image={home.scenes?.hero || "/brand/scenes/hero.webp"} spots={heroLinks} />
        <SideTiles store={store} />
      </div>
      <CategoryGrid categories={categories} products={products} />

      {products.length === 0 && <p className="container-x mt-10 text-center text-muted">{t("Le catalogue est en cours de préparation. Revenez bientôt, ou contactez le magasin.")}</p>}
      <section className={`container-x mt-12 md:mt-16 ${products.length ? "" : "hidden"}`}>
        <div className="mb-3 flex md:mb-4">
          <SectionTitle title={t("Notre sélection")} href="/boutique" />
        </div>
        <FeaturedTabs tabs={tabs} />
      </section>

      <ProductRail title={t("Promotions")} href="/boutique?promo=1" products={promos} />
      <ProductRail title={t("Les plus commandés")} products={popular} />
      <ProductRail title={t("Nouveautés")} href="/boutique?tri=nouveautes" products={newest} />
      <ProductRail title={t("Petits prix : moins de {price}", { price: formatPrice(home.budgetMax) })} href={`/boutique?max=${home.budgetMax}&tri=prix-asc`} products={budget} />
      <BrandGrid brands={usedBrands} />
      <Reviews store={store} />
      <Reassurance items={store.reassurance} />
      <StoreTeaser store={store} />
      <StoreSection store={store} />
    </>
  );
}
