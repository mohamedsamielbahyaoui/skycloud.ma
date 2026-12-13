/**
 * Point d'entrée Cloudflare : sert les pages publiques depuis la mémoire (Cache API) avant d'appeler Next.js.
 *
 * Plan gratuit : 10 ms de calcul par requête, et Cloudflare refuse les calculs trop dépassés s'ils
 * s'enchaînent. Or Next.js seul coûte déjà ~13 ms par page. Règles :
 *  - une page en mémoire et à jour est servie telle quelle (0–1 ms) ;
 *  - une page en mémoire mais dépassée (données modifiées, ou plus de 24 h) est servie quand même, et
 *    recalculée en arrière-plan, au plus une page toutes les 15 s (RENDER_GAP_MS) ;
 *  - une page jamais calculée est calculée tout de suite pour le visiteur, sans file d'attente
 *    (rapidité maximale) ; si Cloudflare refuse le calcul, le navigateur est relancé sur la même page.
 * Chaque centre Cloudflare a sa propre mémoire : chaque page calculée est donc aussi copiée en base
 * (table « page_store »). Un centre dont la mémoire est vide relit cette copie commune au lieu de recalculer.
 * Les calculs passent par une seconde invocation du Worker (liaison SELF) : si Cloudflare la coupe,
 * le visiteur reçoit la version précédente ou la page d'attente, jamais l'erreur Cloudflare.
 * Règles et clés : src/lib/page-cache.ts.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — fichier produit par « npm run cf:build »
import nextWorker from "./.open-next/worker.js";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — identifiant de la compilation Next.js, écrit par scripts/build-id.mjs
import BUILD_ID from "./.open-next/build-id.js";
import {
  changesPublicPages,
  fromSharedRow,
  isFresh,
  isProbe,
  isStorable,
  mediaCacheId,
  MEDIA_TTL_SECONDS,
  PAGE_CACHE_SETTING,
  pageCacheId,
  PAGE_RETRY_SECONDS,
  probeResponse,
  RENDER_GAP_MS,
  SHARED_MAX_CHARS,
  sharedHeaders,
  type SharedRow,
  RETRY_PARAM,
  STORE_SECONDS,
  waitingPage,
} from "./src/lib/page-cache";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — classes exigées par OpenNext (même si elles ne sont pas utilisées)
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

type D1 = { prepare: (sql: string) => { bind: (...v: unknown[]) => { first: <T>() => Promise<T | null>; run: () => Promise<unknown> } } };
type Service = { fetch: (request: Request) => Promise<Response> };
type Env = { DB: D1; SELF?: Service; SESSION_SECRET?: string } & Record<string, unknown>;
type Ctx = { waitUntil: (p: Promise<unknown>) => void; passThroughOnException?: () => void };
type Handler = { fetch: (request: Request, env: Env, ctx: Ctx) => Promise<Response> };

const next = nextWorker as Handler;
const BUILD = String(BUILD_ID || "local");
const KEY_ORIGIN = "https://skycloud.ma/__memoire";
const RENDER_HEADER = "x-sc-render";
// Mémoire remplie avant cette version du point d'entrée (même compilation Next.js) : encore valable
const LEGACY = BUILD === "zmZDkXMyzWIkAxljqPGgj" ? "1dbab13a-2e8e-4ad5-b48e-83c7e75dfd60" : null;

const cache = () => (caches as unknown as { default: Cache }).default;
const keyOf = (path: string) => new Request(`${KEY_ORIGIN}/${path}`);

// Version des données, relue en base au plus toutes les 5 secondes par instance
let memo: { value: string; at: number } | null = null;
async function dataVersion(env: Env): Promise<string> {
  if (memo && Date.now() - memo.at < 5000) return memo.value;
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = ?1").bind(PAGE_CACHE_SETTING).first<{ value: string }>();
  memo = { value: String(row?.value ?? "0"), at: Date.now() };
  return memo.value;
}

async function bumpVersion(env: Env) {
  const value = JSON.stringify(Date.now());
  await env.DB.prepare(
    "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
  )
    .bind(PAGE_CACHE_SETTING, value)
    .run();
  memo = { value, at: Date.now() };
}

/** Copie à stocker : cache public longue durée, version des données et date du calcul. */
function forStorage(response: Response, version: string) {
  const headers = new Headers(response.headers);
  headers.set("x-original-cache-control", headers.get("cache-control") ?? "");
  headers.set("cache-control", `public, max-age=${STORE_SECONDS}`);
  headers.set("x-sc-version", version);
  headers.set("x-sc-time", String(Date.now()));
  headers.delete("vary");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** Réponse au visiteur : en-têtes d'origine (le navigateur ne garde pas la page plus longtemps qu'avant). */
function fromStorage(cached: Response, state: string) {
  const headers = new Headers(cached.headers);
  const original = headers.get("x-original-cache-control");
  for (const h of ["x-original-cache-control", "x-sc-version", "x-sc-time"]) headers.delete(h);
  if (original) headers.set("cache-control", original);
  else headers.delete("cache-control");
  headers.set("x-page-cache", state);
  return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
}

// Verrous (dans le cache de chaque centre Cloudflare + mémoire de l'instance) : calculs étalés dans le temps
let lastRenderAt = 0;
async function takeRenderSlot(page: string, forPage: boolean): Promise<boolean> {
  if (Date.now() - lastRenderAt < RENDER_GAP_MS) return false;
  try {
    const c = cache();
    const global = keyOf("verrou/calcul");
    const own = keyOf(`verrou/page/${page}`);
    if (await c.match(global)) return false;
    if (forPage && (await c.match(own))) return false;
    await c.put(global, new Response("1", { headers: { "cache-control": `public, max-age=${Math.ceil(RENDER_GAP_MS / 1000)}` } }));
    if (forPage) await c.put(own, new Response("1", { headers: { "cache-control": `public, max-age=${PAGE_RETRY_SECONDS}` } }));
  } catch {
    // cache indisponible : on se contente de la limite de l'instance
  }
  lastRenderAt = Date.now();
  return true;
}

/** Calcul de la page par une seconde invocation (coupée seule si Cloudflare refuse le calcul). */
function renderViaSelf(request: Request, env: Env, version: string) {
  const headers = new Headers(request.headers);
  headers.set(RENDER_HEADER, `${env.SESSION_SECRET ?? ""}|${version}`);
  return env.SELF!.fetch(new Request(request.url, { method: "GET", headers }));
}

function waiting(request: Request) {
  const url = new URL(request.url);
  return new Response(waitingPage(url.pathname + url.search), {
    status: 503,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "15", "x-page-cache": "WAIT" },
  });
}

/* Copie commune à tous les centres Cloudflare (table D1 « page_store », voir src/lib/page-cache.ts) */
const SHARED_SELECT = "SELECT version, time, headers, body FROM page_store WHERE key = ?1";

/** Copie commune de la page (seulement si elle est à la version donnée, quand elle est précisée), ou null. */
async function readShared(env: Env, name: string, version?: string): Promise<Response | null> {
  try {
    const row =
      version === undefined
        ? await env.DB.prepare(SHARED_SELECT).bind(name).first<SharedRow>()
        : await env.DB.prepare(`${SHARED_SELECT} AND version = ?2`).bind(name, version).first<SharedRow>();
    return fromSharedRow(row);
  } catch {
    return null; // table absente ou base injoignable : fonctionnement habituel
  }
}

async function writeShared(env: Env, name: string, stored: Response) {
  const body = await stored.text();
  if (body.length > SHARED_MAX_CHARS) return;
  await env.DB.prepare(
    "INSERT INTO page_store (key, version, time, headers, body) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (key) DO UPDATE SET version = excluded.version, time = excluded.time, headers = excluded.headers, body = excluded.body",
  )
    .bind(name, stored.headers.get("x-sc-version") ?? "", Number(stored.headers.get("x-sc-time")) || Date.now(), sharedHeaders(stored.headers), body)
    .run();
  // De temps en temps : effacer les copies des compilations précédentes (elles pointent vers d'anciens fichiers)
  if (Math.random() < 0.05) {
    await env.DB.prepare("DELETE FROM page_store WHERE substr(key, 1, ?2) <> ?1").bind(`${BUILD}/`, BUILD.length + 1).run();
  }
}

async function publicPage(request: Request, env: Env, ctx: Ctx, page: string): Promise<Response> {
  const name = `${BUILD}/${page}`;
  const key = keyOf(name);

  // Invocation de calcul demandée par le cache lui-même (liaison SELF) : calcule, garde et renvoie
  const internal = request.headers.get(RENDER_HEADER);
  if (internal && env.SESSION_SECRET && internal.startsWith(`${env.SESSION_SECRET}|`)) {
    const version = internal.slice(env.SESSION_SECRET.length + 1);
    const headers = new Headers(request.headers);
    headers.delete(RENDER_HEADER);
    const response = await next.fetch(new Request(request.url, { method: "GET", headers }), env, ctx);
    if (!isStorable(response)) return response;
    const stored = forStorage(response.clone(), version);
    const shared = stored.clone();
    ctx.waitUntil(cache().put(key, stored).catch(() => {}));
    ctx.waitUntil(writeShared(env, name, shared).catch(() => {}));
    return response;
  }

  let version: string;
  try {
    version = await dataVersion(env);
  } catch {
    return next.fetch(request, env, ctx); // base injoignable : comportement normal de Next.js
  }

  let cached: Response | undefined;
  try {
    cached = await cache().match(key);
    if (!cached && LEGACY) {
      const old = await cache().match(keyOf(`${LEGACY}/v${encodeURIComponent(version)}/${page}`));
      if (old) {
        ctx.waitUntil(cache().put(key, forStorage(old.clone(), version)).catch(() => {}));
        return fromStorage(old, "HIT");
      }
    }
  } catch {
    cached = undefined;
  }

  const freshOf = (r: Response) => isFresh({ version: r.headers.get("x-sc-version"), time: Number(r.headers.get("x-sc-time")) || 0 }, version);

  // Mémoire de ce centre vide ou dépassée : la copie commune (calculée par un autre centre) évite un calcul
  let source = "HIT";
  if (!cached || !freshOf(cached)) {
    const shared = await readShared(env, name, cached ? version : undefined);
    if (shared && (!cached || freshOf(shared))) {
      ctx.waitUntil(cache().put(key, shared.clone()).catch(() => {}));
      cached = shared;
      source = "SHARED";
    }
  }

  if (cached) {
    const fresh = freshOf(cached);
    // Données modifiées depuis le back-office (produit ajouté, retiré, prix…) : le visiteur reçoit tout de suite
    // la nouvelle version ; l'ancienne n'est servie que si Cloudflare refuse le calcul.
    if (!fresh && env.SELF && cached.headers.get("x-sc-version") !== version) {
      try {
        const response = await renderViaSelf(request, env, version);
        if (response.status < 500) {
          const headers = new Headers(response.headers);
          headers.set("x-page-cache", "MISS");
          return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
        }
        await response.body?.cancel();
      } catch {
        // calcul refusé : version précédente ci-dessous
      }
      return fromStorage(cached, "STALE");
    }
    if (!fresh && env.SELF) {
      // Version précédente servie tout de suite ; nouvelle version calculée en arrière-plan si le moment le permet
      ctx.waitUntil(
        takeRenderSlot(page, true)
          .then((ok) => (ok ? renderViaSelf(request, env, version).then((r) => r.body?.cancel()) : undefined))
          .catch(() => {}),
      );
    }
    return fromStorage(cached, fresh ? source : "STALE");
  }

  // Jamais calculée
  if (!env.SELF) {
    const response = await next.fetch(request, env, ctx);
    if (isStorable(response)) ctx.waitUntil(cache().put(key, forStorage(response.clone(), version)).catch(() => {}));
    return response;
  }
  // Rapidité maximale : la page est calculée tout de suite pour le visiteur, sans attendre son tour.
  // (Si Cloudflare refuse le calcul, le navigateur est relancé sur la même page, voir plus bas.)
  lastRenderAt = Date.now();
  try {
    const response = await renderViaSelf(request, env, version);
    if (response.status < 500) {
      const headers = new Headers(response.headers);
      headers.set("x-page-cache", "MISS");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    }
    await response.body?.cancel();
  } catch {
    // calcul refusé par Cloudflare
  }
  // Calcul refusé : répondre tout de suite (Cloudflare peut couper aussi les requêtes restées en attente
  // au même endroit) et relancer le navigateur sur la même page, sans écran d'attente.
  return retryLater(request);
}

/** Renvoie le navigateur sur la même page (2 fois au plus), puis, en tout dernier recours, la page d'attente. */
function retryLater(request: Request) {
  const url = new URL(request.url);
  const tries = Number(url.searchParams.get(RETRY_PARAM)) || 0;
  if (tries >= 2) return waiting(request);
  url.searchParams.set(RETRY_PARAM, String(tries + 1));
  return new Response(null, { status: 307, headers: { location: url.toString(), "cache-control": "no-store", "x-page-cache": "RETRY" } });
}

/** Images envoyées depuis l'admin : contenu fixe, gardé un an. */
async function media(request: Request, env: Env, ctx: Ctx, id: string): Promise<Response> {
  const key = keyOf(`media${id}`);
  try {
    const cached = await cache().match(key);
    if (cached) return cached;
  } catch {}
  const response = await next.fetch(request, env, ctx);
  if (isStorable(response)) {
    const headers = new Headers(response.headers);
    headers.set("cache-control", `public, max-age=${MEDIA_TTL_SECONDS}, immutable`);
    ctx.waitUntil(cache().put(key, new Response(response.clone().body, { status: 200, headers })).catch(() => {}));
  }
  return response;
}

/* Back-office : si Cloudflare refuse le calcul d'une page (erreur 1102), on réessaie au lieu d'afficher l'erreur */
const DIRECT_HEADER = "x-sc-direct";
const ADMIN_TRIES = 3;

async function adminWithRetry(request: Request, env: Env): Promise<Response> {
  for (let i = 0; i < ADMIN_TRIES; i++) {
    try {
      const headers = new Headers(request.headers);
      headers.set(DIRECT_HEADER, "1");
      const response = await env.SELF!.fetch(new Request(request.url, { method: "GET", headers, redirect: "manual" }));
      if (response.status < 500) return response;
      await response.body?.cancel();
    } catch {
      // calcul refusé par Cloudflare
    }
    if (i < ADMIN_TRIES - 1) await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  return new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="3"><title>Un instant…</title><p style="font:16px system-ui;margin:40px auto;max-width:420px;text-align:center;color:#334">Un instant, la page se charge…</p>',
    { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "3" } },
  );
}

const worker = {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    // Robots pirates (/.env, credentials.json…) : « introuvable » immédiat, sans calculer la page 404 de Next.js
    if (isProbe(new URL(request.url).pathname)) return probeResponse();

    const mediaId = mediaCacheId(request);
    if (mediaId) return media(request, env, ctx, mediaId);

    const page = pageCacheId(request);
    if (page) return publicPage(request, env, ctx, page);

    // Pages du back-office (lecture) : calculées par une seconde invocation, réessayée si Cloudflare la refuse
    const path = new URL(request.url).pathname;
    if (env.SELF && request.method === "GET" && path.startsWith("/admin") && !request.headers.has(DIRECT_HEADER)) {
      return adminWithRetry(request, env);
    }

    const response = await next.fetch(request, env, ctx);
    if (changesPublicPages(request, response.status)) ctx.waitUntil(bumpVersion(env).catch(() => {}));
    return response;
  },
};

export default worker;
