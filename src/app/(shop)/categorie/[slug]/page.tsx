import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/catalog";
import { Listing, type SearchParams } from "@/components/shop/Listing";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cat = (await getCatalog()).categories.find((c) => c.slug === slug);
  if (!cat) return {};
  return {
    title: cat.seo.title ? { absolute: cat.seo.title } : cat.name,
    description: cat.seo.description || cat.seo.intro?.slice(0, 160) || `${cat.name} : prix en dirhams, paiement à la livraison partout au Maroc.`,
    alternates: { canonical: `/categorie/${slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const cat = (await getCatalog()).categories.find((c) => c.slug === slug);
  if (!cat) notFound();
  return (
    <Listing
      title={cat.name}
      lead={cat.seo.intro}
      breadcrumb={[{ label: "Catalogue", href: "/boutique" }, { label: cat.name }]}
      basePath={`/categorie/${slug}`}
      searchParams={await searchParams}
      category={slug}
    />
  );
}
