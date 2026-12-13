import { describe, expect, it } from "vitest";
import { listProducts, parseFilters } from "@/lib/catalog-filter";
import { discountPercent, effectivePrice, type Product } from "@/lib/catalog-types";
import { deriveVariants } from "@/lib/db-setup";
import { shippingFee } from "@/lib/shipping";
import { hashPassword, verifyPassword } from "@/lib/password";
import { contrastText, mergeSettings } from "@/lib/store-pure";

const p = (o: Partial<Product>): Product => ({
  id: 1, slug: "a", sku: "", name: "Produit", brand: "anker", brandName: "ANKER", brandLogo: null, category: "chargeurs", price: 100, promoPrice: null,
  stock: 5, shortDescription: "", description: "", images: [], attributes: {}, variantGroup: null, variantLabel: null,
  featured: false, active: true, createdAt: "2026-01-01T00:00:00.000Z", extra: {}, ...o,
});
const all = [
  p({ id: 1, slug: "a", name: "Chargeur Anker 20 W", price: 99, attributes: { Puissance: "20 W" } }),
  p({ id: 2, slug: "b", name: "Chargeur UGREEN 30 W", brand: "ugreen", brandName: "UGREEN", price: 249, attributes: { Puissance: "30 W" } }),
  p({ id: 3, slug: "c", name: "Écouteurs QCY", brand: "qcy", brandName: "QCY", category: "ecouteurs", price: 300, promoPrice: 240, stock: 0 }),
  p({ id: 4, slug: "d", name: "Câble caché", active: false }),
];

describe("catalogue : filtres, tri, recherche", () => {
  it("masque les produits inactifs", () => expect(listProducts(all, {}).total).toBe(3));
  it("filtre par rayon, marque, prix, stock et promo", () => {
    expect(listProducts(all, { category: "chargeurs" }).total).toBe(2);
    expect(listProducts(all, { brands: ["ugreen", "qcy"] }).total).toBe(2);
    expect(listProducts(all, { min: 100, max: 250 }).items.map((x) => x.slug)).toEqual(["b", "c"]);
    expect(listProducts(all, { inStock: true }).total).toBe(2);
    expect(listProducts(all, { promo: true }).items[0].slug).toBe("c");
  });
  it("trie par prix en tenant compte des promos", () => {
    expect(listProducts(all, { sort: "prix-asc" }).items.map((x) => x.slug)).toEqual(["a", "c", "b"]);
    expect(listProducts(all, { sort: "prix-desc" }).items[0].slug).toBe("b");
  });
  it("recherche sans accents ni majuscules, tous les mots requis", () => {
    expect(listProducts(all, { q: "ecouteurs" }).items[0].slug).toBe("c");
    expect(listProducts(all, { q: "CHARGEUR ugreen" }).total).toBe(1);
    expect(listProducts(all, { q: "chargeur samsung" }).total).toBe(0);
  });
  it("compte les marques sans tenir compte du filtre marque", () => {
    const r = listProducts(all, { category: "chargeurs", brands: ["anker"] });
    expect(r.total).toBe(1);
    expect(r.brands.map((b) => b.value).sort()).toEqual(["anker", "ugreen"]);
  });
  it("filtre par caractéristique", () => {
    const r = listProducts(all, { category: "chargeurs", specs: { Puissance: ["30 W"] } }, ["Puissance"]);
    expect(r.items.map((x) => x.slug)).toEqual(["b"]);
    expect(r.specs[0].values).toHaveLength(2);
  });
  it("pagine", () => {
    const r = listProducts(all, { perPage: 2, page: 2 });
    expect([r.pages, r.items.length]).toEqual([2, 1]);
  });
  it("lit les filtres depuis l'URL", () => {
    const f = parseFilters({ marque: "anker,qcy", min: "50", tri: "prix-asc", stock: "1", "c.Puissance": "20 W|30 W", page: "2", max: "abc" });
    expect(f).toMatchObject({ brands: ["anker", "qcy"], min: 50, max: undefined, sort: "prix-asc", inStock: true, page: 2, specs: { Puissance: ["20 W", "30 W"] } });
    expect(parseFilters({ tri: "n-importe-quoi" }).sort).toBeUndefined();
  });
});

describe("prix, livraison, variantes, mots de passe, réglages", () => {
  it("calcule le prix effectif et la remise", () => {
    expect(effectivePrice({ price: 300, promoPrice: 240 })).toBe(240);
    expect(discountPercent({ price: 300, promoPrice: 240 })).toBe(20);
    expect(effectivePrice({ price: 300, promoPrice: 350 })).toBe(300); // promo incohérente ignorée
  });
  it("calcule les frais de livraison", () => {
    expect(shippingFee({ id: "a", name: "A", fee: 30, freeAbove: null, delay: "" }, 5000)).toBe(30);
    expect(shippingFee({ id: "a", name: "A", fee: 50, freeAbove: 500, delay: "" }, 499)).toBe(50);
    expect(shippingFee({ id: "a", name: "A", fee: 50, freeAbove: 500, delay: "" }, 500)).toBe(0);
  });
  it("regroupe les variantes par nom de base", () => {
    const v = deriveVariants([
      { slug: "n", name: "Soundcore R50i — Noir" },
      { slug: "b", name: "Soundcore R50i — Blanc" },
      { slug: "s", name: "Pura ELE — Rose" },
      { slug: "x", name: "JBL Tune 520BT" },
    ]);
    expect(v.get("n")).toEqual({ group: "Soundcore R50i", label: "Noir" });
    expect(v.get("b")?.label).toBe("Blanc");
    expect(v.has("s")).toBe(false);
    expect(v.has("x")).toBe(false);
  });
  it("hache et vérifie les mots de passe", async () => {
    const h = await hashPassword("S3cret!motdepasse");
    expect(h).not.toContain("S3cret");
    expect(await verifyPassword("S3cret!motdepasse", h)).toBe(true);
    expect(await verifyPassword("mauvais", h)).toBe(false);
    expect(await verifyPassword("x", "format-invalide")).toBe(false);
  });
  it("fusionne les réglages du back-office avec les valeurs de départ", () => {
    const s = mergeSettings({ identity: { name: "Autre Boutique" } as never, reassurance: [] });
    expect(s.identity.name).toBe("Autre Boutique");
    expect(s.identity.tagline).toBeTruthy(); // valeur de départ conservée
    expect(s.reassurance).toEqual([]);
    expect(s.commerce.shippingZones.length).toBeGreaterThan(0);
  });
  it("choisit un texte lisible sur une couleur", () => {
    expect(contrastText("#F4B32E")).toBe("#16191A");
    expect(contrastText("#1F5FD6")).toBe("#FFFFFF");
  });
});
