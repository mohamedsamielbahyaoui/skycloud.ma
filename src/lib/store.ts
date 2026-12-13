/**
 * Réglages de la boutique = valeurs de départ (config/store.config.ts)
 * + modifications enregistrées dans le back-office (table `settings`).
 */
import { unstable_cache } from "next/cache";
import { storeConfig, type StoreSettings } from "@config/store.config";
import { getDb } from "./db";

export type { StoreSettings, ShippingZone, HeroSlide } from "@config/store.config";
export type Store = StoreSettings & { currency: string; domain: string };

import { mergeSettings, type SettingsKey } from "./store-pure";

export * from "./store-pure";

async function loadOverrides(): Promise<Partial<StoreSettings>> {
  const db = await getDb();
  const rows = await db.query<{ key: SettingsKey; value: unknown }>(`SELECT key, value FROM settings`);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

const cachedOverrides = unstable_cache(loadOverrides, ["store-settings"], { tags: ["store"] });

export async function getStore(): Promise<Store> {
  const settings = mergeSettings(await cachedOverrides());
  return { ...settings, currency: storeConfig.currency, domain: process.env.STORE_DOMAIN || storeConfig.domain };
}

export async function saveSetting<K extends SettingsKey>(key: K, value: StoreSettings[K]) {
  const db = await getDb();
  await db.query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    [key, JSON.stringify(value)],
  );
}

/** Sous-ensemble public transmis aux composants navigateur. */
export type PublicStore = {
  ordersOpen: boolean;
  closedMessage: string;
  name: string;
  shortName: string;
  phone: string;
  whatsapp: string;
  cashOnDelivery: boolean;
  storePickup: boolean;
  address: string;
  shippingZones: StoreSettings["commerce"]["shippingZones"];
};

export function toPublicStore(s: Store): PublicStore {
  return {
    ordersOpen: s.commerce.ordersOpen !== false,
    closedMessage: s.commerce.closedMessage || "Les commandes en ligne sont fermées pour le moment. Contactez-nous par téléphone ou WhatsApp.",
    name: s.identity.name,
    shortName: s.identity.shortName,
    phone: s.contact.phone,
    whatsapp: s.contact.whatsapp,
    cashOnDelivery: s.commerce.cashOnDelivery,
    storePickup: s.commerce.storePickup,
    address: s.contact.address,
    shippingZones: s.commerce.shippingZones,
  };
}
