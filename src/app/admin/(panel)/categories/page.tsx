import { requireManager } from "@/lib/auth";
import type { Metadata } from "next";
import { fetchCategories } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { getStore } from "@/lib/store";
import { pickHomeCategories } from "@/lib/home-categories";
import { PageHeader } from "@/components/admin/ui";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { HomeCategoriesPicker } from "@/components/admin/HomeCategoriesPicker";

export const metadata: Metadata = { title: "Catégories" };

export default async function CategoriesPage() {
  await requireManager();
  const db = await getDb();
  const [categories, counts, visible, store] = await Promise.all([
    fetchCategories(db.query),
    db.query<{ category: string; n: number }>(`SELECT category, count(*) AS n FROM products GROUP BY category`),
    // Produits visibles en boutique : ce sont eux qui font apparaître un rayon sur l'accueil
    db.query<{ category: string; n: number }>(`SELECT category, count(*) AS n FROM products WHERE active GROUP BY category`),
    getStore(),
  ]);
  const rows = categories.map((c) => ({ ...c, count: counts.find((x) => x.category === c.slug)?.n ?? 0 }));
  const homeRows = categories.filter((c) => c.active).map((c) => ({ slug: c.slug, name: c.name, count: Number(visible.find((x) => x.category === c.slug)?.n ?? 0) }));
  // Ce que l'accueil affiche actuellement (le choix enregistré, sinon les premiers rayons)
  const current = pickHomeCategories(homeRows.filter((r) => r.count > 0), store.home.categories);
  return (
    <>
      <PageHeader title="Catégories" subtitle="L'ordre définit l'affichage dans le menu et sur l'accueil. Les « filtres » sont les caractéristiques proposées dans la colonne de gauche du rayon." />
      <HomeCategoriesPicker rows={homeRows} initial={{ mobile: current.mobile.map((c) => c.slug), desktop: current.desktop.map((c) => c.slug) }} />
      <CategoryManager categories={rows} />
    </>
  );
}
