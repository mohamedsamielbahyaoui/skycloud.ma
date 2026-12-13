/**
 * Liste des produits pour les suggestions de recherche (chargée par SearchBox au premier usage).
 * Servie depuis la mémoire Cloudflare comme les pages publiques (cf-worker.ts) ; les noms de rayon
 * suivent la langue du visiteur.
 */
import { effectivePrice, getCatalog } from "@/lib/catalog";
import { getLang, t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET() {
  await getLang();
  const { products, categories } = await getCatalog();
  const catName = new Map(categories.map((c) => [c.slug, t(c.name)]));
  const index = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    brand: p.brandName,
    sku: p.sku,
    category: catName.get(p.category) ?? "",
    price: effectivePrice(p),
    image: p.images[0] ?? null,
  }));
  return Response.json(index, { headers: { "Cache-Control": "private, no-cache" } });
}
