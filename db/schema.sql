-- Schéma de la boutique (SQLite / Cloudflare D1). Idempotent : peut être rejoué sans risque.
-- Une base = une boutique. Ne jamais partager une base entre deux clients.
-- Conventions : dates en texte ISO (UTC), JSON en texte, booléens en 0/1 (lus en vrai/faux par src/lib/db.ts).

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Métadonnées des images envoyées ; le fichier lui-même est dans le bucket R2 (binding BUCKET)
CREATE TABLE IF NOT EXISTS media (
  id         TEXT PRIMARY KEY,
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS categories (
  slug      TEXT PRIMARY KEY,
  name      TEXT NOT NULL,
  image     TEXT,
  position  INTEGER NOT NULL DEFAULT 0,
  spec_keys TEXT NOT NULL DEFAULT '[]',
  active    INTEGER NOT NULL DEFAULT 1,
  seo       TEXT NOT NULL DEFAULT '{}'
);

-- Logo de marque envoyé depuis le back-office (sinon : fichier public/brands/<slug>, sinon le nom)
CREATE TABLE IF NOT EXISTS brands (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  logo TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  slug              TEXT NOT NULL UNIQUE,
  sku               TEXT NOT NULL DEFAULT '',
  name              TEXT NOT NULL,
  brand             TEXT NOT NULL DEFAULT '',
  category          TEXT NOT NULL REFERENCES categories(slug) ON UPDATE CASCADE,
  price_cents       INTEGER NOT NULL CHECK (price_cents >= 0),
  promo_cents       INTEGER CHECK (promo_cents IS NULL OR promo_cents >= 0),
  stock             INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  short_description TEXT NOT NULL DEFAULT '',
  description       TEXT NOT NULL DEFAULT '',
  images            TEXT NOT NULL DEFAULT '[]',
  attributes        TEXT NOT NULL DEFAULT '{}',
  variant_group     TEXT,
  variant_label     TEXT,
  featured          INTEGER NOT NULL DEFAULT 0,
  active            INTEGER NOT NULL DEFAULT 1,
  extra             TEXT NOT NULL DEFAULT '{}',
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS products_category_idx ON products(category);

-- Comptes clients (facultatifs : on peut toujours commander sans compte)
CREATE TABLE IF NOT EXISTS customers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  phone            TEXT NOT NULL UNIQUE,
  name             TEXT NOT NULL,
  password_hash    TEXT NOT NULL,
  city             TEXT NOT NULL DEFAULT '',
  address          TEXT NOT NULL DEFAULT '',
  marketing_optin  INTEGER NOT NULL DEFAULT 0,
  email            TEXT NOT NULL DEFAULT '',
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  number         TEXT UNIQUE,
  public_token   TEXT NOT NULL UNIQUE,
  status         TEXT NOT NULL DEFAULT 'nouvelle'
                 CHECK (status IN ('nouvelle','confirmee','expediee','livree','annulee')),
  customer_name  TEXT NOT NULL,
  phone          TEXT NOT NULL,
  city           TEXT NOT NULL,
  address        TEXT NOT NULL,
  note           TEXT NOT NULL DEFAULT '',
  zone_id        TEXT NOT NULL,
  zone_name      TEXT NOT NULL,
  subtotal_cents INTEGER NOT NULL,
  shipping_cents INTEGER NOT NULL,
  total_cents    INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  is_demo        INTEGER NOT NULL DEFAULT 0,
  request_id     TEXT,
  customer_id    INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  admin_note     TEXT NOT NULL DEFAULT '',
  paid_at        TEXT,
  returned_at    TEXT,
  discount_cents INTEGER NOT NULL DEFAULT 0,
  promo_code     TEXT,
  email          TEXT NOT NULL DEFAULT '', -- facultatif : confirmation de commande par e-mail
  emailed_at     TEXT,                     -- e-mails de commande envoyés (une seule fois)
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders(customer_id);
-- Identifiant de la demande envoyé par le navigateur : une même validation ne crée jamais deux commandes
CREATE UNIQUE INDEX IF NOT EXISTS orders_request_idx ON orders(request_id) WHERE request_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS order_items (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       INTEGER,
  slug             TEXT NOT NULL,
  name             TEXT NOT NULL,
  image            TEXT,
  unit_price_cents INTEGER NOT NULL,
  qty              INTEGER NOT NULL CHECK (qty > 0)
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);

CREATE TABLE IF NOT EXISTS admin_users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  -- Rôle : 'admin' (tout) ou 'gestionnaire' (commandes, catalogue, clients ; ni paramètres ni utilisateurs)
  role          TEXT NOT NULL DEFAULT 'admin',
  last_login_at TEXT,
  -- Double authentification (secret chiffré)
  totp_secret   TEXT,
  totp_pending  TEXT,
  totp_enabled  INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS login_attempts (
  id  INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL,
  at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS login_attempts_key_idx ON login_attempts(key, at);

-- Historique des mouvements de stock
CREATE TABLE IF NOT EXISTS stock_movements (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id   INTEGER REFERENCES products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL DEFAULT '',
  delta        INTEGER NOT NULL,
  reason       TEXT NOT NULL,
  note         TEXT NOT NULL DEFAULT '',
  order_id     INTEGER,
  stock_after  INTEGER,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS stock_movements_created_idx ON stock_movements(created_at DESC);

-- Codes de réduction
CREATE TABLE IF NOT EXISTS promo_codes (
  code       TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('percent','fixed','shipping')),
  value      REAL NOT NULL DEFAULT 0,
  min_cents  INTEGER NOT NULL DEFAULT 0,
  starts_on  TEXT,
  ends_on    TEXT,
  max_uses   INTEGER,
  used       INTEGER NOT NULL DEFAULT 0,
  categories TEXT NOT NULL DEFAULT '[]',
  active     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Journal d'activité du back-office
CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id    INTEGER,
  admin_email TEXT NOT NULL DEFAULT '',
  action      TEXT NOT NULL,
  target      TEXT NOT NULL DEFAULT '',
  details     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON audit_log(created_at DESC);

-- Invitations à rejoindre le back-office (lien valable 48 h, une seule fois)
CREATE TABLE IF NOT EXISTS admin_invites (
  token_hash TEXT PRIMARY KEY,
  email      TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'gestionnaire',
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Demandes de suppression de compte client (loi 09-08)
CREATE TABLE IF NOT EXISTS deletion_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  phone       TEXT NOT NULL,
  name        TEXT NOT NULL DEFAULT '',
  reason      TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'ouverte',
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  closed_at   TEXT
);

-- Messages du formulaire de contact et devis
CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  email       TEXT NOT NULL DEFAULT '',
  subject     TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'nouveau',
  ip          TEXT NOT NULL DEFAULT '',
  handled_by  TEXT NOT NULL DEFAULT '',
  handled_at  TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS messages_created_idx ON messages(created_at DESC);

-- Sauvegarde avant chaque import (permet d'annuler le dernier import)
CREATE TABLE IF NOT EXISTS import_backups (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  created_by    TEXT NOT NULL DEFAULT '',
  products      TEXT NOT NULL DEFAULT '[]',
  created_slugs TEXT NOT NULL DEFAULT '[]',
  undone_at     TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Studio de l'accueil : un brouillon (status = 'draft') et l'historique des versions publiées
CREATE TABLE IF NOT EXISTS home_versions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  status       TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  data         TEXT NOT NULL,
  note         TEXT NOT NULL DEFAULT '',
  created_by   TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  published_at TEXT
);
CREATE INDEX IF NOT EXISTS home_versions_status_idx ON home_versions(status, id DESC);

-- Mémoire commune des pages publiques (Cloudflare) : copie HTML partagée par tous les centres Cloudflare,
-- relue quand la mémoire locale d'un centre est vide (voir cf-worker.ts). Contenu jetable, recalculé seul.
CREATE TABLE IF NOT EXISTS page_store (
  key      TEXT PRIMARY KEY,
  version  TEXT NOT NULL,
  time     INTEGER NOT NULL,
  headers  TEXT NOT NULL,
  body     TEXT NOT NULL
);
