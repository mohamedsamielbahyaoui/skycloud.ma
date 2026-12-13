/**
 * Adresse IP réelle du visiteur, pour les limites anti-abus (commandes, connexion, formulaires).
 * Sur Cloudflare, « cf-connecting-ip » est fixé par Cloudflare et ne peut pas être falsifié par le visiteur.
 * « x-forwarded-for » ne sert qu'en local : son premier élément peut être inventé par le client
 * (Cloudflare ajoute la vraie adresse à la fin), il ne doit donc pas servir en production.
 */
export function clientIp(h: { get: (name: string) => string | null }): string {
  const cf = h.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip")?.trim() || "";
}
