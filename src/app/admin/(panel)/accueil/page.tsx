import type { Metadata } from "next";
import { requireManager } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { getStore } from "@/lib/store";
import { getDraft, getPublishedLayout, listVersions } from "@/lib/studio";
import { PageHeader } from "@/components/admin/ui";
import { HomeStudio, type LinkPreset } from "@/components/admin/HomeStudio";

export const metadata: Metadata = { title: "Studio de l'accueil" };

export default async function StudioPage() {
  await requireManager();
  const [store, { products, categories, brands }, live, draft, versions] = await Promise.all([getStore(), getCatalog(), getPublishedLayout(), getDraft(), listVersions()]);
  const budget = `/boutique?max=${store.home.budgetMax}&tri=prix-asc`;
  const cats = categories.filter((c) => products.some((p) => p.category === c.slug));
  const presets: LinkPreset[] = [
    { group: "Pages", label: "Tout le catalogue", href: "/boutique" },
    { group: "Pages", label: "Promotions", href: "/boutique?promo=1" },
    { group: "Pages", label: "Nouveautés", href: "/boutique?tri=nouveautes" },
    { group: "Pages", label: "Petits prix", href: budget },
    { group: "Pages", label: "Magasin et contact", href: "/contact" },
    ...(store.home.faq?.length ? [{ group: "Pages", label: "Questions fréquentes", href: "/faq" }] : []),
    ...cats.map((c) => ({ group: "Rayons", label: c.name, href: `/categorie/${c.slug}` })),
    ...brands.filter((b) => products.some((p) => p.brand === b.slug)).map((b) => ({ group: "Marques", label: b.name, href: `/boutique?marque=${b.slug}` })),
  ];
  const autoMenu = [...cats.slice(0, 6).map((c) => ({ label: c.name, href: `/categorie/${c.slug}` })), { label: "Nouveautés", href: "/boutique?tri=nouveautes" }, { label: "Petits prix", href: budget }];
  return (
    <>
      <PageHeader title="Studio de l'accueil" subtitle="Bannière, ordre des sections et menu. Travaillez sur un brouillon, vérifiez avec l'aperçu, puis publiez." />
      <HomeStudio
        initial={draft?.layout ?? live}
        live={live}
        draftInfo={draft ? { savedAt: draft.savedAt, by: draft.by } : null}
        versions={versions}
        defaults={{ title: store.identity.tagline, text: store.home.messages[0] ?? "", image: store.home.scenes?.hero || "/brand/scenes/hero.webp", budget: formatPrice(store.home.budgetMax) }}
        presets={presets}
        autoMenu={autoMenu}
      />
    </>
  );
}
