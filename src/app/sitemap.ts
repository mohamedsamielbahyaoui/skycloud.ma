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
    { url: `${base}/contact`, priority: 0.2 },
    ...(["livraison", "retours", "cgv", "mentions", "confidentialite"] as const)
      .filter((k) => store.legal[k].trim())
      .map((k) => ({ url: `${base}/${k === "mentions" ? "mentions-legales" : k}`, priority: 0.2 })),
  ];
}
