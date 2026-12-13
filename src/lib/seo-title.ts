/** Longueur au-delà de laquelle Google coupe le titre dans ses résultats. */
export const GOOGLE_TITLE_MAX = 65;

/**
 * Titre Google d'un produit : le titre saisi dans l'admin, sinon « Nom | Boutique ».
 * Trop long : sans le nom de la boutique, puis coupé au dernier mot entier.
 */
export function productGoogleTitle(name: string, site: string, custom?: string): string {
  if (custom?.trim()) return custom.trim();
  const full = `${name} | ${site}`;
  if (full.length <= GOOGLE_TITLE_MAX) return full;
  if (name.length <= GOOGLE_TITLE_MAX) return name;
  const cut = name.slice(0, GOOGLE_TITLE_MAX - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 30 ? cut.slice(0, space) : cut).replace(/[\s—,(–-]+$/, "")}…`;
}
