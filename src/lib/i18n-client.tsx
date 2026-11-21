"use client";

import { createContext, useCallback, useContext } from "react";
import { translate, type Lang } from "./i18n-core";

const LangCtx = createContext<Lang>("fr");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangCtx.Provider value={lang}>{children}</LangCtx.Provider>;
}
export const useLang = () => useContext(LangCtx);
export function useT() {
  const lang = useContext(LangCtx);
  return useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
}
