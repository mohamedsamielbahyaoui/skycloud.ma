import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { ArrowRight } from "lucide-react";
import { getCatalog } from "@/lib/catalog";
import { getStore } from "@/lib/store";
import { getLang, t } from "@/lib/i18n";
import { Breadcrumb } from "@/components/shop/Listing";
import { CategoryTile, categoryCards } from "@/components/home/Sections";

export async function generateMetadata(): Promise<Metadata> {
  const [store, { products, categories }] = await Promise.all([getStore(), getCatalog()]);
  const names = categoryCards(categories, products).map((c) => c.name);
  return {
    title: "Toutes les catégories",
    description: `Tous les rayons ${store.identity.name} : ${names.join(", ")}. Paiement à la livraison partout au Maroc.`,
    alternates: { canonical: "/categories" },
  };
}

/** Tous les rayons du magasin, quel que soit leur nombre (l'accueil n'en montre que 6 ou 8). */
export default async function CategoriesPage() {
  await getLang();
  const { products, categories } = await getCatalog();
  const cats = categoryCards(categories, products);
  return (
    <div className="container-x pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t("Catégories") }]} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.01em] md:text-[40px]">{t("Toutes les catégories")}</h1>
          <p className="mt-1.5 text-muted">{t("{n} rayons, {p} produits", { n: cats.length, p: products.length })}</p>
        </div>
        <Link href="/boutique" className="group inline-flex h-11 items-center gap-2 rounded-btn bg-ink px-5 text-sm font-semibold text-white transition hover:bg-accent">
          {t("Voir tout le catalogue")} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
        </Link>
      </div>
      {cats.length ? (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:mt-8 md:gap-5 lg:grid-cols-4">
          {cats.map((c, i) => (
            <li key={c.slug}>
              <CategoryTile c={c} i={i} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-10 text-center text-muted">{t("Le catalogue est en cours de préparation. Revenez bientôt, ou contactez le magasin.")}</p>
      )}
    </div>
  );
}
