import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [store, { products, categories }] = await Promise.all([getStore(), getCatalog()]);
  const base = `https://${store.domain}`;
  // Dates de mise à jour : Google repasse en priorité sur les pages qui ont changé
  const changed = (p: (typeof products)[number]) => p.updatedAt ?? p.createdAt;
  const latest = (list: typeof products) => list.map(changed).sort().at(-1);
  const all = latest(products);
  return [
    // Pages principales, mises en avant (sous-liens Google) : accueil, catégories, catalogue, contact
    { url: base, changeFrequency: "daily", priority: 1, lastModified: all },
    { url: `${base}/categories`, changeFrequency: "weekly", priority: 0.9, lastModified: all },
    { url: `${base}/boutique`, changeFrequency: "daily", priority: 0.9, lastModified: all },
    { url: `${base}/contact`, changeFrequency: "monthly", priority: 0.8 },
    ...categories.map((c) => ({
      url: `${base}/categorie/${c.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
      lastModified: latest(products.filter((p) => p.category === c.slug)),
    })),
    ...products.map((p) => ({ url: `${base}/produit/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.6, lastModified: changed(p) })),
    // Pages légales (CGV, mentions, confidentialité) : cachées à Google, donc absentes du plan
    ...(store.legal.livraison.trim() ? [{ url: `${base}/livraison`, priority: 0.3 }] : []),
  ];
}
