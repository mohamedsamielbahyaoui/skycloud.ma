/** Lecture du catalogue depuis la base (mise en cache, invalidée par le back-office). */
import { unstable_cache } from "next/cache";
import { fromCents, getDb, type Query } from "./db";
import { brandLogo } from "./brand-logos";
import { promoActive, type Brand, type Category, type CategorySeo, type Product, type ProductExtra } from "./catalog-types";

export * from "./catalog-types";

type ProductRow = {
  id: number;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  brand_name: string | null;
  brand_logo: string | null;
  category: string;
  price_cents: number;
  promo_cents: number | null;
  stock: number;
  short_description: string;
  description: string;
  images: string[];
  attributes: Record<string, string>;
  variant_group: string | null;
  variant_label: string | null;
  featured: boolean;
  active: boolean;
  created_at: Date | string;
  updated_at?: Date | string | null;
  extra: ProductExtra | null;
};

export const PRODUCT_SELECT = `SELECT p.*, b.name AS brand_name, b.logo AS brand_logo FROM products p LEFT JOIN brands b ON b.slug = p.brand`;

export function mapProduct(r: ProductRow): Product {
  return {
    id: r.id,
    slug: r.slug,
    sku: r.sku,
    name: r.name,
    brand: r.brand,
    brandName: r.brand_name ?? r.brand,
    brandLogo: brandLogo(r.brand, r.brand_logo),
    category: r.category,
    price: fromCents(r.price_cents),
    promoPrice: r.promo_cents == null ? null : fromCents(r.promo_cents),
    stock: r.stock,
    shortDescription: r.short_description,
    description: r.description,
    images: r.images ?? [],
    attributes: r.attributes ?? {},
    variantGroup: r.variant_group,
    variantLabel: r.variant_label,
    featured: r.featured,
    active: r.active,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: r.updated_at && !Number.isNaN(new Date(r.updated_at).getTime()) ? new Date(r.updated_at).toISOString() : undefined,
    extra: r.extra ?? {},
  };
}

type CategoryRow = { slug: string; name: string; image: string | null; position: number; spec_keys: string[]; active: boolean; seo: CategorySeo | null };
export const mapCategory = (r: CategoryRow): Category => ({
  slug: r.slug,
  name: r.name,
  image: r.image,
  position: r.position,
  specKeys: r.spec_keys ?? [],
  active: r.active,
  seo: r.seo ?? {},
});

export async function fetchProducts(q: Query, where = "", params: unknown[] = []) {
  return (await q<ProductRow>(`${PRODUCT_SELECT} ${where} ORDER BY p.id`, params)).map(mapProduct);
}
export async function fetchCategories(q: Query) {
  return (await q<CategoryRow>(`SELECT * FROM categories ORDER BY position, name`)).map(mapCategory);
}

type Catalog = { products: Product[]; categories: Category[]; brands: Brand[] };

/** Tout le catalogue actif, en une fois : adapté aux boutiques de quelques centaines de produits. */
export const getCatalog = unstable_cache(
  async (): Promise<Catalog> => {
    const db = await getDb();
    const [products, categories, brands] = await Promise.all([
      fetchProducts(db.query, "WHERE p.active"),
      fetchCategories(db.query),
      db.query<Brand>(`SELECT slug, name, logo FROM brands ORDER BY name`),
    ]);
    // Boutique : une promo programmée n'apparaît qu'entre ses dates
    const live = products.map((p) => (p.promoPrice != null && !promoActive(p.extra) ? { ...p, promoPrice: null } : p));
    return { products: live, categories: categories.filter((c) => c.active), brands };
  },
  ["catalog"],
  { tags: ["catalog"], revalidate: 600 },
);

export async function getProductBySlug(slug: string) {
  return (await getCatalog()).products.find((p) => p.slug === slug) ?? null;
}

export function categoryStats(products: Product[], slug: string) {
  const list = products.filter((p) => p.category === slug);
  const prices = list.map((p) => (p.promoPrice != null && p.promoPrice < p.price ? p.promoPrice : p.price));
  return { count: list.length, minPrice: prices.length ? Math.min(...prices) : null };
}

/** Produits les plus vendus (commandes non annulées). Vide tant qu'il n'y a pas assez de ventes. */
export const getPopularSlugs = unstable_cache(
  async (): Promise<string[]> => {
    const db = await getDb();
    const rows = await db.query<{ slug: string }>(
      `SELECT i.slug FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE o.status <> 'annulee'
       GROUP BY i.slug ORDER BY sum(i.qty) DESC, i.slug LIMIT 12`,
    );
    return rows.map((r) => r.slug);
  },
  ["popular-slugs"],
  { tags: ["catalog"], revalidate: 900 },
);
