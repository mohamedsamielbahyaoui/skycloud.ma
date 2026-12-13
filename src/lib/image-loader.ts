/**
 * Chargeur d'images de next/image.
 * Sur Cloudflare, l'optimiseur (/_next/image) ne lit que les fichiers statiques (public/…) :
 * les photos envoyées depuis l'administration (/media/<id>, servies par une route) y échouaient
 * (« upstream response is invalid ») et s'affichaient cassées. Elles sont donc servies directement,
 * déjà en WebP ; tout le reste passe par l'optimiseur comme avant.
 */
type LoaderArgs = { src: string; width: number; quality?: number };

export default function imageLoader({ src, width, quality }: LoaderArgs) {
  if (src.startsWith("/media/")) return `${src}?w=${width}`; // la largeur est ignorée par la route, elle sert seulement au srcset
  if (src.startsWith("data:") || src.startsWith("blob:")) return src;
  // Fichiers du site (public/…), déjà en WebP aux bonnes dimensions : servis directement par Cloudflare,
  // sans passer par l'optimiseur. Chaque photo optimisée coûtait un calcul serveur, ce que le plan
  // gratuit (10 ms par requête) ne supporte pas. Le paramètre w sert seulement au srcset du navigateur.
  if (src.startsWith("/")) return `${src}?w=${width}`;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`;
}
