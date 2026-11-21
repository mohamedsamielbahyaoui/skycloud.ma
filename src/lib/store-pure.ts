/** Fonctions pures sur les réglages (sans base ni cache) — utilisables partout, y compris dans les tests. */
import { storeConfig, type StoreSettings } from "@config/store.config";

export type { StoreSettings } from "@config/store.config";

export const SETTINGS_KEYS = ["identity", "theme", "contact", "commerce", "home", "reassurance", "seo", "legal"] as const;
export type SettingsKey = (typeof SETTINGS_KEYS)[number];

export function mergeSettings(overrides: Partial<StoreSettings>): StoreSettings {
  const d = storeConfig.defaults;
  const pick = <K extends SettingsKey>(k: K): StoreSettings[K] => {
    const o = overrides[k];
    if (o === undefined || o === null) return d[k];
    return (Array.isArray(d[k]) ? o : { ...d[k], ...(o as object) }) as StoreSettings[K];
  };
  return {
    identity: pick("identity"),
    theme: pick("theme"),
    contact: pick("contact"),
    commerce: pick("commerce"),
    home: pick("home"),
    reassurance: pick("reassurance"),
    seo: pick("seo"),
    legal: pick("legal"),
  };
}

/* ───────── Couleurs ───────── */

function luminance(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Texte lisible (noir ou blanc) sur une couleur de fond. */
export const contrastText = (hex: string) => (luminance(hex) > 0.42 ? "#16191A" : "#FFFFFF");

export function themeCssVars(theme: StoreSettings["theme"]): Record<string, string> {
  return {
    "--accent": theme.accent,
    "--on-accent": contrastText(theme.accent),
    "--dark": theme.dark,
    "--highlight": theme.highlight,
    "--on-highlight": contrastText(theme.highlight),
  };
}
