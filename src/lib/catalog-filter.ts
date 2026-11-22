/** Recherche, filtres, tri et pagination du catalogue — fonctions pures (testées). */
import { effectivePrice, type Product } from "./catalog-types";

export type SortKey = "pertinence" | "prix-asc" | "prix-desc" | "nouveautes" | "nom";
export const SORTS: { key: SortKey; label: string }[] = [
  { key: "pertinence", label: "Pertinence" },
  { key: "prix-asc", label: "Prix croissant" },
  { key: "prix-desc", label: "Prix décroissant" },
  { key: "nouveautes", label: "Nouveautés" },
  { key: "nom", label: "Nom (A → Z)" },
];

export type Filters = {
  q?: string;
  category?: string;
  brands?: string[];
  min?: number;
  max?: number;
  inStock?: boolean;
  promo?: boolean;
  specs?: Record<string, string[]>; // caractéristique → valeurs acceptées
  sort?: SortKey;
  page?: number;
  perPage?: number;
};

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function searchScore(p: Product, terms: string[]) {
  const name = normalize(p.name);
  const hay = normalize(`${p.name} ${p.brandName} ${p.sku} ${p.shortDescription} ${Object.values(p.attributes).join(" ")}`);
  let score = 0;
  for (const t of terms) {
    if (!hay.includes(t)) return 0;
    score += name.startsWith(t) ? 5 : name.includes(t) ? 3 : 1;
  }
  return score;
}

export type Facet = { value: string; label: string; count: number };
export type ListResult = {
  items: Product[];
  total: number;
  page: number;
  pages: number;
  brands: Facet[];
  specs: { key: string; values: Facet[] }[];
  priceRange: { min: number; max: number } | null;
};

export function listProducts(all: Product[], f: Filters, specKeys: string[] = []): ListResult {
  const terms = normalize(f.q ?? "").split(/\s+/).filter(Boolean);
  const scores = new Map<string, number>();

  // 1. Périmètre : rayon + recherche (sert de base aux compteurs des filtres)
  const scope = all.filter((p) => {
    if (!p.active) return false;
    if (f.category && p.category !== f.category) return false;
    if (terms.length) {
      const s = searchScore(p, terms);
      if (!s) return false;
      scores.set(p.slug, s);
    }
    return true;
  });

  const matches = (p: Product, skip?: string) => {
    const price = effectivePrice(p);
    if (skip !== "brand" && f.brands?.length && !f.brands.includes(p.brand)) return false;
    if ((f.min != null || f.max != null) && price <= 0) return false;
    if (f.min != null && price < f.min) return false;
    if (f.max != null && price > f.max) return false;
    if (f.inStock && p.stock <= 0) return false;
    if (f.promo && !(p.promoPrice != null && p.promoPrice < p.price)) return false;
    for (const [k, vals] of Object.entries(f.specs ?? {})) {
      if (skip === `spec:${k}` || !vals.length) continue;
      if (!vals.includes(p.attributes[k])) return false;
    }
    return true;
  };

  const countBy = (list: Product[], get: (p: Product) => [string, string] | null): Facet[] => {
    const m = new Map<string, Facet>();
    for (const p of list) {
      const kv = get(p);
      if (!kv) continue;
      const cur = m.get(kv[0]);
      if (cur) cur.count++;
      else m.set(kv[0], { value: kv[0], label: kv[1], count: 1 });
    }
    return [...m.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"));
  };

  // 2. Compteurs : chaque filtre est compté sans lui-même (on peut cocher plusieurs marques)
  const brands = countBy(scope.filter((p) => matches(p, "brand")), (p) => [p.brand, p.brandName]);
  const specs = specKeys
    .map((key) => ({
      key,
      values: countBy(scope.filter((p) => matches(p, `spec:${key}`)), (p) => (p.attributes[key] ? [p.attributes[key], p.attributes[key]] : null)),
    }))
    .filter((s) => s.values.length > 1);
  const prices = scope.map(effectivePrice).filter((v) => v > 0);
  const priceRange = prices.length ? { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) } : null;

  // 3. Résultats filtrés + tri
  const filtered = scope.filter((p) => matches(p));
  const sort = f.sort ?? "pertinence";
  const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, "fr");
  filtered.sort((a, b) => {
    switch (sort) {
      case "prix-asc":
        return (effectivePrice(a) || Infinity) - (effectivePrice(b) || Infinity) || byName(a, b);
      case "prix-desc":
        return effectivePrice(b) - effectivePrice(a) || byName(a, b);
      case "nouveautes":
        return b.createdAt.localeCompare(a.createdAt) || b.id - a.id;
      case "nom":
        return byName(a, b);
      default:
        return (
          (scores.get(b.slug) ?? 0) - (scores.get(a.slug) ?? 0) ||
          Number(b.stock > 0) - Number(a.stock > 0) ||
          Number(b.featured) - Number(a.featured) ||
          a.id - b.id
        );
    }
  });

  // 4. Pagination
  const perPage = f.perPage ?? 24;
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  return { items: filtered.slice((page - 1) * perPage, page * perPage), total: filtered.length, page, pages, brands, specs, priceRange };
}

/** Lit les filtres depuis les paramètres d'URL (?marque=a,b&min=100&tri=prix-asc…). */
export function parseFilters(sp: Record<string, string | string[] | undefined>, base: Partial<Filters> = {}): Filters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) as string | undefined;
  const num = (k: string) => {
    const n = Number(one(k));
    return one(k) && Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const specs: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(sp)) {
    if (k.startsWith("c.") && v) specs[k.slice(2)] = (Array.isArray(v) ? v : [v]).flatMap((x) => x.split("|")).filter(Boolean);
  }
  const sort = one("tri") as SortKey | undefined;
  return {
    q: one("q")?.slice(0, 80),
    brands: one("marque")?.split(",").filter(Boolean),
    min: num("min"),
    max: num("max"),
    inStock: one("stock") === "1",
    promo: one("promo") === "1",
    specs,
    sort: SORTS.some((s) => s.key === sort) ? sort : undefined,
    page: num("page"),
    ...base,
  };
}
