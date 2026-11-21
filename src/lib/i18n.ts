/** Traduction côté serveur. La langue vient du cookie « lang » ; elle est fixée une fois par requête. */
import { cache } from "react";
import { cookies } from "next/headers";
import { isLang, LANG_COOKIE, translate, type Lang } from "./i18n-core";

const store = cache(() => ({ lang: "fr" as Lang }));

/** À appeler en tête de chaque page et layout (asynchrone) avant d'utiliser t(). */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isLang(v) ? v : "fr";
  store().lang = lang;
  return lang;
}

export const t = (key: string, vars?: Record<string, string | number>) => translate(store().lang, key, vars);
export const currentLang = () => store().lang;
