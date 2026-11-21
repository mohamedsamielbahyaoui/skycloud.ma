"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/** Favoris : liste de produits gardée sur l'appareil du visiteur (aucun compte nécessaire). */
const KEY = "favs:v1";
type Ctx = { ready: boolean; slugs: string[]; has: (slug: string) => boolean; toggle: (slug: string) => void };
const FavCtx = createContext<Ctx | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(raw)) setSlugs(raw.filter((s) => typeof s === "string").slice(0, 200));
    } catch {}
    setReady(true);
    const on = (e: StorageEvent) => e.key === KEY && setSlugs(e.newValue ? JSON.parse(e.newValue) : []);
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  const toggle = useCallback((slug: string) => {
    setSlugs((cur) => {
      const next = cur.includes(slug) ? cur.filter((s) => s !== slug) : [slug, ...cur].slice(0, 200);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);
  const value = useMemo(() => ({ ready, slugs, has: (s: string) => slugs.includes(s), toggle }), [ready, slugs, toggle]);
  return <FavCtx.Provider value={value}>{children}</FavCtx.Provider>;
}

export function useFavorites() {
  const c = useContext(FavCtx);
  if (!c) throw new Error("useFavorites doit être utilisé dans <FavoritesProvider>");
  return c;
}
