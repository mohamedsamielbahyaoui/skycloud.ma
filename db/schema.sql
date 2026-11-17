-- Schéma de la boutique (PostgreSQL). Idempotent : peut être rejoué sans risque.
-- Une base = une boutique. Ne jamais partager une base entre deux clients.

CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media (
  id         text PRIMARY KEY,
  mime       text NOT NULL,
  data       text NOT NULL, -- base64
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  slug      text PRIMARY KEY,
  name      text NOT NULL,
  image     text,
  position  int NOT NULL DEFAULT 0,
  spec_keys jsonb NOT NULL DEFAULT '[]',
  active    boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS brands (
  slug text PRIMARY KEY,
  name text NOT NULL
);

-- Logo de marque envoyé depuis le back-office (sinon : fichier public/brands/<slug>, sinon le nom)
ALTER TABLE brands ADD COLUMN IF NOT EXISTS logo text;

CREATE TABLE IF NOT EXISTS products (
  id                serial PRIMARY KEY,
  slug              text NOT NULL UNIQUE,
  sku               text NOT NULL DEFAULT '',
  name              text NOT NULL,
  brand             text NOT NULL DEFAULT '',
  category          text NOT NULL REFERENCES categories(slug) ON UPDATE CASCADE,
  price_cents       int NOT NULL CHECK (price_cents >= 0),
  promo_cents       int CHECK (promo_cents IS NULL OR promo_cents >= 0),
  stock             int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  short_description text NOT NULL DEFAULT '',
  description       text NOT NULL DEFAULT '',
  images            jsonb NOT NULL DEFAULT '[]',
  attributes        jsonb NOT NULL DEFAULT '{}',
  variant_group     text,
  variant_label     text,
  featured          boolean NOT NULL DEFAULT false,
  active            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_category_idx ON products(category);

CREATE TABLE IF NOT EXISTS orders (
  id             serial PRIMARY KEY,
  number         text UNIQUE,
  public_token   text NOT NULL UNIQUE,
  status         text NOT NULL DEFAULT 'nouvelle'
                 CHECK (status IN ('nouvelle','confirmee','expediee','livree','annulee')),
  customer_name  text NOT NULL,
  phone          text NOT NULL,
  city           text NOT NULL,
  address        text NOT NULL,
  note           text NOT NULL DEFAULT '',
  zone_id        text NOT NULL,
  zone_name      text NOT NULL,
  subtotal_cents int NOT NULL,
  shipping_cents int NOT NULL,
  total_cents    int NOT NULL,
  payment_method text NOT NULL DEFAULT 'cod',
  is_demo        boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at DESC);
-- Identifiant de la demande envoyé par le navigateur : une même validation ne crée jamais deux commandes
ALTER TABLE orders ADD COLUMN IF NOT EXISTS request_id text;
CREATE UNIQUE INDEX IF NOT EXISTS orders_request_idx ON orders(request_id) WHERE request_id IS NOT NULL;

-- Comptes clients (facultatifs : on peut toujours commander sans compte)
CREATE TABLE IF NOT EXISTS customers (
  id            serial PRIMARY KEY,
  phone         text NOT NULL UNIQUE,
  name          text NOT NULL,
  password_hash text NOT NULL,
  city          text NOT NULL DEFAULT '',
  address       text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id int REFERENCES customers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders(customer_id);

CREATE TABLE IF NOT EXISTS order_items (
  id               serial PRIMARY KEY,
  order_id         int NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       int,
  slug             text NOT NULL,
  name             text NOT NULL,
  image            text,
  unit_price_cents int NOT NULL,
  qty              int NOT NULL CHECK (qty > 0)
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);

CREATE TABLE IF NOT EXISTS admin_users (
  id            serial PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Rôle : 'admin' (tout) ou 'gestionnaire' (commandes, catalogue, clients ; ni paramètres ni utilisateurs)
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'admin';

CREATE TABLE IF NOT EXISTS login_attempts (
  id  serial PRIMARY KEY,
  key text NOT NULL,
  at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_key_idx ON login_attempts(key, at);
