"use server";

import { effectivePrice, getCatalog, toCard } from "@/lib/catalog";
import type { ProductCardData } from "@/lib/catalog-types";
import type { CartFresh } from "@/lib/cart";

/** Renvoie les prix et stocks actuels des produits du panier. */
export async function refreshCart(slugs: string[]): Promise<CartFresh[]> {
  const wanted = new Set(slugs.slice(0, 60).map(String));
  const { products } = await getCatalog();
  return products
    .filter((p) => wanted.has(p.slug))
    .map((p) => ({ slug: p.slug, name: p.name, price: effectivePrice(p), image: p.images[0] ?? null, stock: p.stock, available: p.active }));
}

/** Cartes produit pour une liste d'identifiants (page « Mes favoris »). */
export async function productCards(slugs: string[]): Promise<ProductCardData[]> {
  const wanted = slugs.slice(0, 200).map(String);
  const { products } = await getCatalog();
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  return wanted.flatMap((s) => (bySlug.has(s) ? [toCard(bySlug.get(s)!)] : []));
}
