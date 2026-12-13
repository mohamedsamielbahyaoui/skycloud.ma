/**
 * Accès base de données — une base par boutique, en SQLite.
 *  - Cloudflare Workers (production) → D1, binding « DB » (comme Digitex)
 *  - Node (développement, tests, scripts) → SQLite embarqué (node:sqlite), fichier ./.data/store.sqlite
 * Le même SQL tourne dans les deux cas. Les paramètres s'écrivent $1, $2… (convertis en ?1, ?2…).
 * Les colonnes JSON, booléennes et les paramètres sont convertis ici, pour que le reste du code
 * garde les mêmes types qu'avec l'ancienne base PostgreSQL.
 */
import fs from "node:fs";
import path from "node:path";

export type Row = Record<string, unknown>;
export type Query = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
export type Statement = { text: string; params?: unknown[] };
export type Db = {
  kind: "d1" | "sqlite" | "memory";
  query: Query;
  exec: (sql: string) => Promise<void>;
  /** Plusieurs écritures en une seule transaction atomique (lot D1 ou BEGIN/COMMIT). */
  batch: (statements: Statement[]) => Promise<Row[][]>;
  close: () => Promise<void>;
};

const SCHEMA_PATH = path.join(process.cwd(), "db", "schema.sql");

/** Colonnes stockées en JSON (texte) : relues en objets. */
const JSON_COLUMNS = new Set(["value", "images", "attributes", "extra", "spec_keys", "seo", "categories", "products", "created_slugs", "data"]);
/** Colonnes booléennes (0/1 en base) : relues en vrai/faux. */
const BOOL_COLUMNS = new Set(["active", "featured", "is_demo", "marketing_optin", "totp_enabled"]);

/** Convertit les paramètres JS en valeurs acceptées par SQLite / D1. */
function bindable(params: unknown[]): unknown[] {
  return params.map((v) => {
    if (v === undefined) return null;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v instanceof Date) return v.toISOString();
    if (v !== null && typeof v === "object" && !(v instanceof Uint8Array)) return JSON.stringify(v);
    return v;
  });
}

/** Relit les colonnes JSON et booléennes d'une ligne. */
function decodeRow(row: Row): Row {
  for (const k of Object.keys(row)) {
    const v = row[k];
    if (BOOL_COLUMNS.has(k) && (v === 0 || v === 1)) row[k] = v === 1;
    else if (JSON_COLUMNS.has(k) && typeof v === "string") {
      try {
        row[k] = JSON.parse(v);
      } catch {
        /* texte simple : on garde la valeur */
      }
    }
  }
  return row;
}

/** « $1 » → « ?1 » (SQLite) */
const toSqlite = (text: string) => text.replace(/\$(\d+)/g, "?$1");

/** Découpe un script SQL en instructions (le schéma ne contient pas de « ; » dans ses textes). */
export function splitStatements(sql: string): string[] {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
}

/* ───────────── SQLite local (développement, tests, scripts) ───────────── */

export async function openLocalDb(file?: string): Promise<Db> {
  const { DatabaseSync } = await import("node:sqlite");
  if (file) fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new DatabaseSync(file ?? ":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  const run = (text: string, params: unknown[] = []): Row[] => {
    const stmt = sqlite.prepare(toSqlite(text));
    const args = bindable(params);
    // Requête qui renvoie des lignes (SELECT, ou INSERT/UPDATE … RETURNING)
    if (stmt.columns().length > 0) return (stmt.all(...(args as never[])) as Row[]).map(decodeRow);
    stmt.run(...(args as never[]));
    return [];
  };
  const query: Query = async (text, params = []) => run(text, params) as never;
  const db: Db = {
    kind: file ? "sqlite" : "memory",
    query,
    exec: async (text) => {
      for (const s of splitStatements(text)) sqlite.exec(s);
    },
    batch: async (statements) => {
      sqlite.exec("BEGIN");
      try {
        const out = statements.map((s) => run(s.text, s.params ?? []));
        sqlite.exec("COMMIT");
        return out;
      } catch (err) {
        sqlite.exec("ROLLBACK");
        throw err;
      }
    },
    close: async () => sqlite.close(),
  };
  return db;
}

/* ───────────── Cloudflare D1 (production) ───────────── */

type D1Like = {
  prepare: (sql: string) => { bind: (...a: unknown[]) => { all: () => Promise<{ results: Row[] }> } };
  batch: (stmts: unknown[]) => Promise<{ results: Row[] }[]>;
};

export function openD1(database: D1Like): Db {
  const prepared = (text: string, params: unknown[] = []) => database.prepare(toSqlite(text)).bind(...bindable(params));
  const query: Query = async (text, params = []) => {
    const r = await (prepared(text, params) as { all: () => Promise<{ results: Row[] }> }).all();
    return r.results.map(decodeRow) as never;
  };
  return {
    kind: "d1",
    query,
    exec: async (text) => {
      for (const s of splitStatements(text)) await database.prepare(s).bind().all();
    },
    batch: async (statements) => {
      const res = await database.batch(statements.map((s) => prepared(s.text, s.params ?? [])));
      return res.map((r) => r.results.map(decodeRow));
    },
    close: async () => {},
  };
}

/** Colonnes ajoutées après coup : « CREATE TABLE IF NOT EXISTS » ne les crée pas sur une base existante. */
const ADDED_COLUMNS: [table: string, column: string, definition: string][] = [
  ["customers", "email", "TEXT NOT NULL DEFAULT ''"],
  ["orders", "email", "TEXT NOT NULL DEFAULT ''"],
  ["orders", "emailed_at", "TEXT"],
];

export async function applySchema(db: Db) {
  await db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
  for (const [table, column, definition] of ADDED_COLUMNS) {
    const [has] = await db.query(`SELECT 1 AS ok FROM pragma_table_info('${table}') WHERE name = $1`, [column]);
    if (!has) await db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
  // Connexion client par e-mail : une adresse = un compte
  await db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS customers_email_idx ON customers(email) WHERE email <> ''`);
}

type Global = { __storeDb?: Promise<Db> };
const g = globalThis as Global;

/** Vrai sur Cloudflare Workers (runtime où le binding D1 existe). */
export const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

async function d1FromContext(): Promise<Db | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const binding = (env as unknown as { DB?: D1Like }).DB;
    return binding ? openD1(binding) : null;
  } catch {
    return null;
  }
}

/** Connexion unique : D1 sur Workers, SQLite local ailleurs. */
export function getDb(): Promise<Db> {
  if (onWorkers) {
    return d1FromContext().then((db) => {
      if (!db) throw new Error("Base D1 introuvable : vérifier le binding « DB » dans wrangler.jsonc.");
      return db;
    });
  }
  g.__storeDb ??= (async () => {
    const file = process.env.SQLITE_PATH ?? path.join(process.cwd(), ".data", "store.sqlite");
    const db = await openLocalDb(file);
    const { setupDatabase } = await import("./db-setup");
    await setupDatabase(db, { quiet: true });
    return db;
  })();
  return g.__storeDb;
}

/** Vrai si les données ne survivent pas au redémarrage (base en mémoire, sans base persistante). */
export async function isEphemeralDb() {
  return (await getDb()).kind === "memory";
}

export const toCents = (dh: number) => Math.round(dh * 100);
export const fromCents = (c: number) => c / 100;
