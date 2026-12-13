/** Rayons affichés sur l'accueil : 6 sur téléphone, 8 sur ordinateur, choisis dans le back-office (Catégories). */
export const HOME_CATEGORIES_MAX = { mobile: 6, desktop: 8 } as const;
export type HomeCategoriesChoice = { mobile: string[]; desktop: string[] };

/**
 * Applique le choix du back-office aux rayons disponibles (déjà triés et non vides).
 * Rayon supprimé, masqué ou vidé : ignoré. Aucun choix : les premiers rayons, dans l'ordre du menu.
 */
export function pickHomeCategories<T extends { slug: string }>(available: T[], choice?: Partial<HomeCategoriesChoice> | null) {
  const bySlug = new Map(available.map((c) => [c.slug, c]));
  const pick = (slugs: string[] | undefined, max: number) => {
    const chosen = [...new Set(slugs ?? [])].map((s) => bySlug.get(s)).filter((c): c is T => !!c).slice(0, max);
    return chosen.length ? chosen : available.slice(0, max);
  };
  return { mobile: pick(choice?.mobile, HOME_CATEGORIES_MAX.mobile), desktop: pick(choice?.desktop, HOME_CATEGORIES_MAX.desktop) };
}
