import { describe, expect, it } from "vitest";
import { GOOGLE_TITLE_MAX, productGoogleTitle } from "@/lib/seo-title";

describe("titre Google des produits", () => {
  it("garde le titre saisi dans l'admin", () => {
    expect(productGoogleTitle("Nom très long", "Sky Cloud", "  Titre court | Sky Cloud ")).toBe("Titre court | Sky Cloud");
  });
  it("ajoute le nom de la boutique quand ça tient", () => {
    expect(productGoogleTitle("TP-Link Archer C54", "Sky Cloud")).toBe("TP-Link Archer C54 | Sky Cloud");
  });
  it("raccourcit un nom trop long sans couper un mot", () => {
    const name = "TP-Link Omada EAP215-Bridge KIT — Pont Wi-Fi extérieur 5 GHz (jusqu'à 5 km) avec accessoires";
    const t = productGoogleTitle(name, "Sky Cloud");
    expect(t.length).toBeLessThanOrEqual(GOOGLE_TITLE_MAX);
    expect(t.endsWith("…")).toBe(true);
    expect(name.startsWith(t.slice(0, -1))).toBe(true);
  });
  it("retire le nom de la boutique si le nom seul tient", () => {
    const name = "TP-Link Omada EAP215-Bridge KIT — Pont Wi-Fi extérieur 5 GHz";
    expect(productGoogleTitle(name, "Sky Cloud")).toBe(name);
  });
});
