import { describe, expect, it } from "vitest";
import { productSchema } from "@/lib/validation";
import { missingInfo } from "@/lib/catalog-types";

const base = { name: "Produit test", slug: "produit-test", category: "gaming-audio", stock: "10", images: [], attributes: {}, extra: {} };

describe("fiche produit du back-office", () => {
  it("demande le prix quand il est vide, accepte 0 (prix sur demande)", () => {
    const vide = productSchema.safeParse({ ...base, price: "" });
    expect(vide.success).toBe(false);
    expect(JSON.stringify(vide.error?.issues)).toContain("Indiquez le prix");
    const zero = productSchema.safeParse({ ...base, price: "0" });
    expect(zero.success, JSON.stringify(zero.error?.issues)).toBe(true);
    expect(productSchema.safeParse({ ...base, price: "350" }).success).toBe(true);
  });
  it("liste simplement ce qu'il reste à ajouter", () => {
    expect(missingInfo({ images: [], shortDescription: "", description: "", price: 0, attributes: {}, extra: {} } as never)).toEqual([
      "des photos", "une description courte", "une description détaillée", "des caractéristiques", "la garantie", "l'état (neuf ou occasion)",
    ]);
  });
});
