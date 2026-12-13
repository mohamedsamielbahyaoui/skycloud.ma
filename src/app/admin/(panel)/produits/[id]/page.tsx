import { requireManager } from "@/lib/auth";
import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { getStore } from "@/lib/store";
import { Flash, PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/ProductForm";

export const metadata: Metadata = { title: "Produit" };

export default async function ProductEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  await requireManager();
  const { id } = await params;
  const { ok } = await searchParams;
  const db = await getDb();
  const isNew = id === "nouveau";
  const [store, categories, brands, found] = await Promise.all([
    getStore(),
    fetchCategories(db.query),
    db.query<{ name: string }>(`SELECT name FROM brands ORDER BY name`),
    isNew || !/^\d+$/.test(id) ? Promise.resolve([]) : fetchProducts(db.query, "WHERE p.id = $1", [Number(id)]),
  ]);
  const product = found[0] ?? null;
  if (!isNew && !product) notFound();

  return (
    <>
      <Link href="/admin/produits" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Tous les produits
      </Link>
      <Flash message={ok === "copie" ? "Copie créée (masquée) : modifiez-la puis publiez-la." : undefined} />
      <PageHeader title={product ? product.name : "Nouveau produit"}>
        {product?.active && (
          <Link href={`/produit/${product.slug}`} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-btn bg-white px-4 text-[13.5px] font-semibold ring-1 ring-line hover:ring-ink/40">
            Voir la fiche <ExternalLink className="size-4" />
          </Link>
        )}
      </PageHeader>
      {categories.length ? (
        <ProductForm product={product} categories={categories} brands={brands.map((b) => b.name)} siteName={store.identity.name} domain={store.domain} />
      ) : (
        <p className="rounded-card bg-white p-6 text-sm ring-1 ring-line">
          Créez d&apos;abord une catégorie dans{" "}
          <Link href="/admin/categories" className="font-semibold text-accent underline">
            Catégories
          </Link>
          .
        </p>
      )}
    </>
  );
}
