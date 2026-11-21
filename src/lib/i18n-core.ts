/** Langues du site. Le français est la langue source : les clés du dictionnaire sont les textes français. */
import { DICT } from "./i18n-dict";

export const LANGS = ["fr", "ar", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_LABELS: Record<Lang, string> = { fr: "Français", ar: "العربية", en: "English" };
export const LANG_COOKIE = "lang";
export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);
export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");

/** Traduit un texte français. Variables : « {n} produits » avec { n: 3 }. Texte inconnu : il reste en français. */
export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  let out = lang === "fr" ? key : (DICT[key]?.[lang] ?? key);
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}
