/**
 * Accès base de données — une base par boutique.
 *  - DATABASE_URL défini  → PostgreSQL (production : Neon, Supabase, VPS…)
 *  - sinon                → PGlite, un PostgreSQL embarqué dans ./.data (développement, tests)
 * Le même SQL tourne dans les deux cas.
 */
import fs from "node:fs";
import path from "node:path";

export type Row = Record<string, unknown>;
export type Query = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
export type Db = {
  kind: "postgres" | "pglite" | "memory";
  query: Query;
  exec: (sql: string) => Promise<void>;
  tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
};

const SCHEMA_PATH = path.join(process.cwd(), "db", "schema.sql");

async function openPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: 5, prepare: false, idle_timeout: 20, onnotice: () => {} });
  return {
    kind: "postgres",
    query: (text, params = []) => sql.unsafe(text, params as never[]) as never,
    exec: async (text) => {
      await sql.unsafe(text);
    },
    tx: (fn) => sql.begin((t) => fn((text, params = []) => t.unsafe(text, params as never[]) as never)) as never,
    close: () => sql.end(),
  };
}

export async function openPglite(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dataDir) fs.mkdirSync(dataDir, { recursive: true });
  const pg = new PGlite(dataDir);
  await pg.waitReady;
  return {
    kind: dataDir ? "pglite" : "memory",
    query: async (text, params = []) => (await pg.query(text, params as never[])).rows as never,
    exec: async (text) => {
      await pg.exec(text);
    },
    tx: (fn) => pg.transaction((t) => fn(async (text, params = []) => (await t.query(text, params as never[])).rows as never)) as never,
    close: () => pg.close(),
  };
}

export async function applySchema(db: Db) {
  await db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
}

type Global = { __storeDb?: Promise<Db> };
const g = globalThis as Global;

/**
 * Cloudflare Workers : une connexion ne peut pas servir à deux requêtes différentes.
 * On en ouvre donc une par requête (clé : le contexte d'exécution de la requête), partagée
 * par toutes les lectures de cette requête.
 */
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
const perRequest = new WeakMap<object, Promise<Db>>();

async function requestDb(url: string): Promise<Db> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { ctx } = await getCloudflareContext({ async: true });
  let db = perRequest.get(ctx);
  if (!db) {
    db = openPostgres(url);
    perRequest.set(ctx, db); // les sockets sont fermés par Cloudflare à la fin de la requête
  }
  return db;
}

/** Connexion unique par processus (survit au rechargement à chaud en développement). */
export function getDb(): Promise<Db> {
  if (onWorkers && process.env.DATABASE_URL) return requestDb(process.env.DATABASE_URL);
  g.__storeDb ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (url) return openPostgres(url);
    // Sans DATABASE_URL : base embarquée. Sur un hébergement sans disque (Vercel), elle vit en mémoire.
    const serverless = !!process.env.VERCEL;
    const db = await openPglite(serverless ? undefined : path.join(process.cwd(), ".data", "pg"));
    const { setupDatabase } = await import("./db-setup");
    await setupDatabase(db, { quiet: true });
    return db;
  })();
  return g.__storeDb;
}

/** Vrai si les données ne survivent pas au redémarrage (démo sans base configurée). */
export async function isEphemeralDb() {
  return (await getDb()).kind === "memory";
}

export const toCents = (dh: number) => Math.round(dh * 100);
export const fromCents = (c: number) => c / 100;
