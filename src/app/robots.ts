import type { MetadataRoute } from "next";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const store = await getStore();
  // Une démonstration ne doit jamais apparaître dans Google
  if (store.demoMode) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/panier", "/commande", "/recherche"] },
    sitemap: `https://${store.domain}/sitemap.xml`,
  };
}
