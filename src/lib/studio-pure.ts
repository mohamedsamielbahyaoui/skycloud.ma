/** Studio de l'accueil : description de la page d'accueil (bannière, ordre des sections, menu). Sans base : utilisable partout. */

export const SECTIONS = [
  { id: "categories", label: "Rayons", help: "Tuiles illustrées de chaque rayon", defaultTitle: "" },
  { id: "selection", label: "Notre sélection", help: "Produits à la une, en onglets par rayon", defaultTitle: "Notre sélection" },
  { id: "promos", label: "Promotions", help: "Produits avec un prix barré en cours", defaultTitle: "Promotions" },
  { id: "popular", label: "Les plus commandés", help: "Calculé à partir des vraies commandes", defaultTitle: "Les plus commandés" },
  { id: "newest", label: "Nouveautés", help: "Derniers produits ajoutés", defaultTitle: "Nouveautés" },
  { id: "budget", label: "Petits prix", help: "Produits sous le montant choisi dans Paramètres", defaultTitle: "Petits prix : moins de {price}" },
  { id: "brands", label: "Marques", help: "Logos des marques présentes au catalogue", defaultTitle: "" },
  { id: "reviews", label: "Avis Google", help: "Masqué tant qu'aucun avis n'est renseigné", defaultTitle: "" },
  { id: "reassurance", label: "Engagements", help: "Livraison, paiement, garantie, conseil", defaultTitle: "" },
  { id: "storeTeaser", label: "Bandeau magasin", help: "Photo du magasin et invitation à venir", defaultTitle: "" },
  { id: "store", label: "Magasin, carte et horaires", help: "Adresse, carte et coordonnées", defaultTitle: "" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
export const TITLED: SectionId[] = SECTIONS.filter((s) => s.defaultTitle).map((s) => s.id);

export type MenuLink = { label: string; href: string };

export type HomeLayout = {
  /** Champs vides = valeur par défaut (slogan, premier message du bandeau, photo d'origine…). */
  banner: { title: string; text: string; image: string; ctaLabel: string; ctaHref: string; sideTiles: boolean };
  sections: { id: SectionId; visible: boolean; title: string }[];
  /** null = menu automatique (6 premiers rayons, Nouveautés, Petits prix). */
  menu: MenuLink[] | null;
};

export const DEFAULT_LAYOUT: HomeLayout = {
  banner: { title: "", text: "", image: "", ctaLabel: "", ctaHref: "", sideTiles: true },
  sections: SECTIONS.map((s) => ({ id: s.id, visible: true, title: "" })),
  menu: null,
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Lien autorisé : page du site (/…) ou adresse https complète. */
export const isSafeHref = (h: string) => /^\/(?!\/)[^\s"'<>\\]*$/.test(h) || /^https:\/\/[^\s"'<>\\]+$/.test(h);

/** Remet en forme une description lue en base ou envoyée par le navigateur (sections manquantes ajoutées, inconnues retirées). */
export function normalizeLayout(raw: unknown): HomeLayout {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof HomeLayout, unknown>>;
  const b = (r.banner && typeof r.banner === "object" ? r.banner : {}) as Record<string, unknown>;
  const href = str(b.ctaHref, 300);
  const known = new Set<string>(SECTIONS.map((s) => s.id));
  const seen = new Set<string>();
  const sections: HomeLayout["sections"] = [];
  for (const s of Array.isArray(r.sections) ? r.sections : []) {
    const id = s && typeof s === "object" ? String((s as { id?: unknown }).id) : "";
    if (!known.has(id) || seen.has(id)) continue;
    seen.add(id);
    sections.push({ id: id as SectionId, visible: (s as { visible?: unknown }).visible !== false, title: TITLED.includes(id as SectionId) ? str((s as { title?: unknown }).title, 80) : "" });
  }
  for (const s of SECTIONS) if (!seen.has(s.id)) sections.push({ id: s.id, visible: true, title: "" });
  const menu = Array.isArray(r.menu)
    ? r.menu
        .map((m) => ({ label: str((m as MenuLink)?.label, 40), href: str((m as MenuLink)?.href, 300) }))
        .filter((m) => m.label && isSafeHref(m.href))
        .slice(0, 10)
    : null;
  return {
    banner: {
      title: str(b.title, 120),
      text: str(b.text, 300),
      image: typeof b.image === "string" && (/^\/(media|catalog|brand)\/[\w./-]+$/.test(b.image) || b.image.startsWith("data:image/")) ? b.image : "",
      ctaLabel: str(b.ctaLabel, 40),
      ctaHref: isSafeHref(href) ? href : "",
      sideTiles: b.sideTiles !== false,
    },
    sections,
    menu,
  };
}

export const sameLayout = (a: HomeLayout, b: HomeLayout) => JSON.stringify(normalizeLayout(a)) === JSON.stringify(normalizeLayout(b));
