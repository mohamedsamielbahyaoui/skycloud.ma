import { requireManager } from "@/lib/auth";
import type { Metadata } from "next";
import { fetchCategories } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { CategoryManager } from "@/components/admin/CategoryManager";

export const metadata: Metadata = { title: "Catégories" };

export default async function CategoriesPage() {
  await requireManager();
  const db = await getDb();
  const [categories, counts] = await Promise.all([fetchCategories(db.query), db.query<{ category: string; n: number }>(`SELECT category, count(*)::int AS n FROM products GROUP BY category`)]);
  const rows = categories.map((c) => ({ ...c, count: counts.find((x) => x.category === c.slug)?.n ?? 0 }));
  return (
    <>
      <PageHeader title="Catégories" subtitle="L'ordre définit l'affichage dans le menu. Les « filtres » sont les caractéristiques proposées dans la colonne de gauche du rayon." />
      <CategoryManager categories={rows} />
    </>
  );
}
