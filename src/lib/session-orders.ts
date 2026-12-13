/**
 * Commandes passées sans compte pendant la visite en cours (côté navigateur).
 * sessionStorage : elles restent tant que l'onglet est ouvert, puis disparaissent ;
 * le client peut créer un compte pour les garder (elles y sont alors rattachées).
 */
const KEY = "orders:session:v1";
const TOKEN = /^[\w-]{16,40}$/;

/** Jetons de commande valides (liste ou texte « a,b,c »), 20 au plus. */
export const cleanTokens = (tokens: unknown): string[] =>
  (Array.isArray(tokens) ? tokens : String(tokens ?? "").split(",")).map((t) => String(t).trim()).filter((t) => TOKEN.test(t)).slice(0, 20);

export function sessionOrderTokens(): string[] {
  try {
    const list = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((t): t is string => typeof t === "string" && TOKEN.test(t)).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function rememberSessionOrder(token: string) {
  if (!TOKEN.test(token)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify([token, ...sessionOrderTokens().filter((t) => t !== token)].slice(0, 20)));
  } catch {}
}

export function forgetSessionOrders() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

/** Coordonnées de la dernière commande sur cet appareil (pré-remplissage de l'inscription). */
export function lastCheckoutDetails(): { name?: string; phone?: string; email?: string } {
  try {
    const s = JSON.parse(localStorage.getItem("checkout:v1") ?? "{}");
    return { name: s.name || undefined, phone: s.phone || undefined, email: s.email || undefined };
  } catch {
    return {};
  }
}
