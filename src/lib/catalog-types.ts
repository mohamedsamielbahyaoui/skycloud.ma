export type Product = {
  id: number;
  slug: string;
  sku: string;
  name: string;
  brand: string; // slug de la marque
  brandName: string;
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
};

export type Category = { slug: string; name: string; image: string | null; position: number; specKeys: string[]; active: boolean };
export type Brand = { slug: string; name: string; logo?: string | null };

export const effectivePrice = (p: Pick<Product, "price" | "promoPrice">) =>
  p.promoPrice != null && p.promoPrice < p.price ? p.promoPrice : p.price;

export const discountPercent = (p: Pick<Product, "price" | "promoPrice">) =>
  p.promoPrice != null && p.promoPrice < p.price ? Math.round((1 - p.promoPrice / p.price) * 100) : 0;

/** Version allégée pour les cartes produit (envoyée au navigateur). */
export type ProductCardData = Pick<Product, "slug" | "name" | "brandName" | "price" | "promoPrice" | "stock" | "category"> & {
  image: string | null;
  hoverImage: string | null;
};

export const toCard = (p: Product): ProductCardData => ({
  slug: p.slug,
  name: p.name,
  brandName: p.brandName,
  price: p.price,
  promoPrice: p.promoPrice,
  stock: p.stock,
  category: p.category,
  image: p.images[0] ?? null,
  hoverImage: p.images[1] ?? null,
});
