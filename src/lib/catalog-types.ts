/** Informations complémentaires d'une fiche produit (toutes facultatives). */
export type ProductExtra = {
  barcode?: string; // code-barres EAN
  manufacturerRef?: string; // référence fabricant (affichée sur la fiche)
  subcategory?: string;
  condition?: string; // Neuf, Comme neuf, Reconditionné, Occasion…
  warranty?: string; // ex. 6 mois
  promoStart?: string; // AAAA-MM-JJ : promo active à partir de ce jour
  promoEnd?: string; // AAAA-MM-JJ : promo active jusqu'à ce jour inclus
  lowStock?: number; // seuil d'alerte (défaut 3)
  seoTitle?: string;
  seoDescription?: string;
  nameAr?: string;
  nameEn?: string;
  shortAr?: string;
  shortEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  cutout?: string; // image détourée (bannière d'accueil)
};

export const CONDITIONS = ["Neuf", "Neuf, jamais utilisé", "Comme neuf", "Parfait état", "Très bon état", "Reconditionné", "Occasion"] as const;
export const WARRANTIES = ["", "1 mois", "3 mois", "4 mois", "6 mois", "1 an", "2 ans"] as const;

/** La promo est-elle en cours aujourd'hui (dates incluses) ? Sans date : toujours. */
export function promoActive(extra: ProductExtra | undefined, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  if (extra?.promoStart && day < extra.promoStart) return false;
  if (extra?.promoEnd && day > extra.promoEnd) return false;
  return true;
}

/** Éléments manquants d'une fiche (bandeau « Fiche à compléter »). */
export function missingInfo(p: Pick<Product, "images" | "shortDescription" | "description" | "price" | "extra" | "attributes">) {
  // Ce qu'il reste à ajouter sur la fiche (affiché « Ajoutez : … » dans le back-office)
  const out: string[] = [];
  if (!p.images.length) out.push("des photos");
  if (!p.shortDescription.trim()) out.push("une description courte");
  if (!p.description.trim()) out.push("une description détaillée");
  if (!Object.keys(p.attributes).length) out.push("des caractéristiques");
  if (!p.extra.warranty) out.push("la garantie");
  if (!p.extra.condition && !p.attributes["État"]) out.push("l'état (neuf ou occasion)");
  return out;
}

export type Product = {
  id: number;
  slug: string;
  sku: string;
  name: string;
  brand: string; // slug de la marque
  brandName: string;
  /** Logo de la marque (envoyé depuis le back-office ou livré avec le site), sinon null : le nom est affiché. */
  brandLogo: string | null;
  category: string;
  price: number; // prix public en DH
  promoPrice: number | null;
  stock: number;
  shortDescription: string;
  description: string;
  images: string[];
  attributes: Record<string, string>;
  variantGroup: string | null;
  variantLabel: string | null;
  featured: boolean;
  active: boolean;
  createdAt: string;
  /** Dernière modification (plan du site : Google repasse plus vite sur les fiches changées). */
  updatedAt?: string;
  extra: ProductExtra;
};

export type CategorySeo = { title?: string; description?: string; intro?: string };
export type Category = { slug: string; name: string; image: string | null; position: number; specKeys: string[]; active: boolean; seo: CategorySeo };
export type Brand = { slug: string; name: string; logo?: string | null };

export const effectivePrice = (p: Pick<Product, "price" | "promoPrice">) =>
  p.promoPrice != null && p.promoPrice < p.price ? p.promoPrice : p.price;

/** Prix à 0 : « Prix sur demande » (pas de vente en ligne pour ce produit). */
export const onRequest = (p: Pick<Product, "price" | "promoPrice">) => effectivePrice(p) <= 0;

export const discountPercent = (p: Pick<Product, "price" | "promoPrice">) =>
  p.promoPrice != null && p.promoPrice < p.price ? Math.round((1 - p.promoPrice / p.price) * 100) : 0;

/** Version allégée pour les cartes produit (envoyée au navigateur). */
export type ProductCardData = Pick<Product, "slug" | "name" | "brandName" | "brandLogo" | "price" | "promoPrice" | "stock" | "category"> & {
  image: string | null;
  hoverImage: string | null;
};

export const toCard = (p: Product): ProductCardData => ({
  slug: p.slug,
  name: p.name,
  brandName: p.brandName,
  brandLogo: p.brandLogo,
  price: p.price,
  promoPrice: p.promoPrice,
  stock: p.stock,
  category: p.category,
  image: p.images[0] ?? null,
  hoverImage: p.images[1] ?? null,
});
