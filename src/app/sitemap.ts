import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [store, { products, categories }] = await Promise.all([getStore(), getCatalog()]);
  const base = `https://${store.domain}`;
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/boutique`, changeFrequency: "daily", priority: 0.8 },
    ...categories.map((c) => ({ url: `${base}/categorie/${c.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...products.map((p) => ({ url: `${base}/produit/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...["contact", "livraison", "retours", "cgv", "mentions-legales", "confidentialite"].map((p) => ({ url: `${base}/${p}`, priority: 0.2 })),
  ];
}
