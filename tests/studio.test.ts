import { describe, expect, it } from "vitest";
import { DEFAULT_LAYOUT, isSafeHref, normalizeLayout, sameLayout, SECTIONS } from "../src/lib/studio-pure";

describe("Studio de l'accueil", () => {
  it("rien d'enregistré : accueil d'origine complet", () => {
    expect(normalizeLayout(null)).toEqual(DEFAULT_LAYOUT);
    expect(normalizeLayout({}).sections.map((s) => s.id)).toEqual(SECTIONS.map((s) => s.id));
  });

  it("garde l'ordre choisi, ajoute les sections manquantes, retire les inconnues et les doublons", () => {
    const l = normalizeLayout({ sections: [{ id: "store", visible: true }, { id: "pirate" }, { id: "promos", visible: false, title: "Soldes" }, { id: "store" }] });
    expect(l.sections.slice(0, 2)).toEqual([
      { id: "store", visible: true, title: "" },
      { id: "promos", visible: false, title: "Soldes" },
    ]);
    expect(l.sections).toHaveLength(SECTIONS.length);
  });

  it("n'accepte que des liens internes ou https", () => {
    expect(isSafeHref("/boutique?promo=1")).toBe(true);
    expect(isSafeHref("https://exemple.ma/page")).toBe(true);
    expect(isSafeHref("javascript:alert(1)")).toBe(false);
    expect(isSafeHref("//pirate.com")).toBe(false);
    const l = normalizeLayout({ banner: { ctaHref: "javascript:alert(1)" }, menu: [{ label: "OK", href: "/contact" }, { label: "KO", href: "data:text/html,x" }, { label: "", href: "/faq" }] });
    expect(l.banner.ctaHref).toBe("");
    expect(l.menu).toEqual([{ label: "OK", href: "/contact" }]);
  });

  it("photo de bannière : seulement une image du site ou un envoi", () => {
    expect(normalizeLayout({ banner: { image: "/media/abc123" } }).banner.image).toBe("/media/abc123");
    expect(normalizeLayout({ banner: { image: "https://pirate.com/x.jpg" } }).banner.image).toBe("");
    expect(sameLayout(normalizeLayout({ menu: null }), DEFAULT_LAYOUT)).toBe(true);
  });
});
