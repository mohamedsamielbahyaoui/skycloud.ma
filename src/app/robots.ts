import type { MetadataRoute } from "next";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const store = await getStore();
  return {
    // Filtres et tris de la boutique et des rayons (?marque=…, ?tri=…) : des milliers de combinaisons sans
    // intérêt pour les moteurs, et chacune coûte un calcul. Les pages sans filtre restent explorées.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/panier", "/commande", "/recherche", "/boutique?", "/categorie/*?"] },
    sitemap: `https://${store.domain}/sitemap.xml`,
  };
}
