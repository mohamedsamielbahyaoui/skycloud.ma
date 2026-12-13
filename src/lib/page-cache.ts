/**
 * Mémoire des pages publiques (Cloudflare, plan gratuit).
 *
 * Le plan gratuit des Workers n'accorde que 10 ms de calcul par requête ; une page Next.js en demande
 * 40 à 135. Les pages publiques sont donc calculées une fois puis resservies depuis le cache Cloudflare
 * (Cache API, gratuit) : quelques millisecondes au lieu d'un rendu complet.
 *
 * Fraîcheur : la clé contient une « version » enregistrée en base (réglage « page-cache »). Toute action
 * du back-office ou toute commande (requête POST sur /admin… ou /commande…) change la version : les
 * pages sont alors recalculées à la visite suivante. Sans action, une page reste au plus 24 heures.
 *
 * Jamais en mémoire : panier, commande, compte, favoris, back-office, aperçu du Studio, requêtes
 * internes de Next.js (RSC), réponses qui posent un cookie. Le panier et les favoris vivent dans le
 * navigateur : une même page convient à tous les visiteurs.
 */

export const PAGE_CACHE_SETTING = "page-cache";
export const PAGE_TTL_SECONDS = 86400; // 24 h : chaque action du back-office ou commande renouvelle déjà la mémoire
export const MEDIA_TTL_SECONDS = 31536000;

const HOST = "skycloud.ma";

/** Pages publiques identiques pour tous les visiteurs (à la langue près). */
const PUBLIC_PAGE =
  /^\/(?:|boutique|categories|categorie\/[\w-]+|produit\/[\w-]+|contact|livraison|cgv|mentions-legales|confidentialite|devis-cameras|recherche|robots\.txt|sitemap\.xml|search-index\.json)$/;

/** Paramètres d'URL qui changent réellement la page (filtres du catalogue, recherche). Les autres (utm…) sont ignorés. */
const LISTING_PARAMS = new Set(["q", "marque", "min", "max", "stock", "promo", "tri", "page"]);
const LISTING_PAGE = /^\/(?:boutique|categorie\/[\w-]+|recherche)$/;

const LANGS = new Set(["fr", "ar", "en"]);

function cookieValue(cookie: string | null, name: string): string | undefined {
  if (!cookie) return undefined;
  for (const part of cookie.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

/** Vrai pour une requête interne de Next.js (navigation RSC, préchargement, action serveur). */
function isNextInternal(url: URL, headers: Headers) {
  return (
    url.searchParams.has("_rsc") ||
    headers.has("rsc") ||
    headers.has("next-router-state-tree") ||
    headers.has("next-router-prefetch") ||
    headers.has("next-action")
  );
}

/** Requête HTTPS sur le domaine principal (les redirections www/http restent gérées par Next.js). */
function isCanonical(url: URL, headers: Headers) {
  if (url.hostname !== HOST) return false;
  const visitor = headers.get("cf-visitor");
  return !visitor || visitor.includes('"https"');
}

/**
 * Partie variable de la clé de cache d'une page publique, ou null si la page ne doit pas être mise en mémoire.
 * Exemple : « fr/boutique?marque=imou&tri=prix-asc ».
 */
export function pageCacheId(request: { method: string; url: string; headers: Headers }): string | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (!isCanonical(url, request.headers) || isNextInternal(url, request.headers)) return null;
  if (!PUBLIC_PAGE.test(url.pathname)) return null;
  const cookie = request.headers.get("cookie");
  if (cookieValue(cookie, "home_preview") === "1") return null; // aperçu du Studio de l'accueil
  const lang = cookieValue(cookie, "lang");
  const params: string[] = [];
  if (LISTING_PAGE.test(url.pathname)) {
    for (const [k, v] of url.searchParams) {
      if (LISTING_PARAMS.has(k) || k.startsWith("c.")) params.push(`${encodeURIComponent(k)}=${encodeURIComponent(v.slice(0, 120))}`);
    }
    params.sort();
  }
  return `${lang && LANGS.has(lang) ? lang : "fr"}${url.pathname}${params.length ? `?${params.join("&")}` : ""}`;
}

/** Image envoyée depuis le back-office (/media/<id>) : contenu fixe pour un identifiant donné. */
export function mediaCacheId(request: { method: string; url: string; headers: Headers }): string | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  if (!isCanonical(url, request.headers)) return null;
  return /^\/media\/[a-f0-9]{16,40}$/.test(url.pathname) ? url.pathname : null;
}

// Fichiers que les robots pirates cherchent (mots de passe, sauvegardes, scripts d'autres logiciels) :
// le site n'en a aucun, on répond « introuvable » sans calculer de page. Seul .json légitime : /search-index.json.
const PROBE_EXT = /\.(?:env|ya?ml|json|php\d?|phtml|aspx?|jsp|cgi|bak|backup|old|orig|save|swp|sql|sqlite3?|db|tfstate|ini|conf|config|cfg|log|git|zip|tar|gz|tgz|rar|7z|pem|key|crt|p12|pfx|sh|py|rb|toml|lock|properties|xsd|wsdl)$/i;

/** Fichiers que des robots demandent sans cesse et qui n'existent pas sur le site. */
const ABSENT_FILES = new Set(["/ads.txt", "/app-ads.txt", "/security.txt", "/.well-known/security.txt", "/humans.txt"]);

/** Adresse d'un robot pirate : un élément commençant par un point (hors /.well-known/) ou une extension de fichier sensible,
 * ou un fichier connu absent du site (ads.txt, security.txt…). */
export function isProbe(pathname: string): boolean {
  if (ABSENT_FILES.has(pathname.toLowerCase())) return true;
  if (pathname === "/search-index.json" || pathname.startsWith("/_next/") || pathname.startsWith("/.well-known/")) return false;
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return true; // adresse mal encodée : aucune page du site
  }
  return /\/\./.test(path) || PROBE_EXT.test(path.replace(/\/+$/, ""));
}

/** Réponse « introuvable » de quelques octets pour les robots pirates (gardée un jour par leurs caches). */
export function probeResponse(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400", "x-robots-tag": "noindex" },
  });
}

/** Une écriture du back-office ou une commande peut changer les pages publiques (prix, stock, réglages…). */
export function changesPublicPages(request: { method: string; url: string }, status: number) {
  if (request.method !== "POST" || status >= 400) return false;
  const path = new URL(request.url).pathname;
  return path === "/admin" || path.startsWith("/admin/") || path === "/commande" || path.startsWith("/commande/");
}

/** Réponse qu'on peut garder en mémoire : succès, sans cookie, page HTML ou fichier attendu. */
export function isStorable(response: { status: number; headers: Headers }) {
  return response.status === 200 && !response.headers.has("set-cookie");
}

/* ───────── Version précédente plutôt qu'une erreur (calculs étalés dans le temps) ───────── */

/** Une page gardée reste « à jour » tant que les données n'ont pas changé, et au plus 24 h. */
export function isFresh(stored: { version: string | null; time: number }, current: string, now = Date.now()) {
  return stored.version === current && now - stored.time < PAGE_TTL_SECONDS * 1000;
}

/** Délai minimal entre deux calculs de page lancés par le cache (le plan gratuit refuse les calculs en rafale). */
export const RENDER_GAP_MS = 15000; // mises à jour en arrière-plan seulement : les visiteurs n'attendent jamais
/** Paramètre ajouté quand le navigateur est relancé après un calcul refusé (ignoré par la clé de mémoire). */
export const RETRY_PARAM = "_sc";
/** Une même page n'est pas recalculée plus d'une fois par période. */
export const PAGE_RETRY_SECONDS = 120;
/** Les copies restent disponibles une semaine (servies comme « version précédente » si besoin). */
export const STORE_SECONDS = 7 * 24 * 3600;

/* ───────── Copie commune à tous les centres Cloudflare (table D1 « page_store ») ───────── */
// La mémoire (Cache API) est propre à chaque centre Cloudflare : un visiteur passant par un autre centre
// (réseau mobile…) tombait sur une mémoire vide et devait attendre un nouveau calcul. Chaque page calculée
// est donc aussi copiée en base : n'importe quel centre la relit en quelques millisecondes, sans la recalculer.

/** Taille maximale d'une page copiée en base (D1 accepte 2 Mo par valeur). */
export const SHARED_MAX_CHARS = 1_500_000;

export type SharedRow = { version: string; time: number; headers: string; body: string };

/** En-têtes enregistrés avec la copie commune (type, cache, sécurité). */
export function sharedHeaders(headers: Headers): string {
  return JSON.stringify([...headers].filter(([k]) => k !== "x-sc-version" && k !== "x-sc-time"));
}

/** Page reconstruite depuis la copie commune (mêmes en-têtes qu'une copie locale), ou null si illisible. */
export function fromSharedRow(row: SharedRow | null): Response | null {
  if (!row || typeof row.body !== "string") return null;
  try {
    const list: unknown = JSON.parse(row.headers);
    if (!Array.isArray(list)) return null;
    const headers = new Headers(list as [string, string][]);
    headers.set("x-sc-version", String(row.version));
    headers.set("x-sc-time", String(Number(row.time) || 0));
    return new Response(row.body, { status: 200, headers });
  } catch {
    return null;
  }
}

/** Page d'attente (très rare) : page jamais calculée et calcul impossible à cet instant. */
export function waitingPage(path: string) {
  const safe = path.replace(/[<>"'&]/g, "");
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="12"><title>Un instant… | Sky Cloud</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0B1426;background:#F4F7FB}main{max-width:420px;padding:32px;text-align:center}h1{font-size:22px;margin:0 0 10px}p{margin:0 0 18px;color:#5B6577;line-height:1.5}a{display:inline-block;padding:12px 20px;border-radius:999px;background:#0B1426;color:#fff;text-decoration:none;font-weight:600}</style></head><body><main><h1>La page se prépare…</h1><p>Elle s'affiche automatiquement dans quelques secondes.</p><a href="${safe}">Réessayer</a></main></body></html>`;
}
