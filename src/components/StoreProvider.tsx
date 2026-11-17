"use client";

import { createContext, useContext } from "react";
import type { PublicStore } from "@/lib/store";

const Ctx = createContext<PublicStore | null>(null);

export function StoreProvider({ store, children }: { store: PublicStore; children: React.ReactNode }) {
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

/** Réglages publics de la boutique (nom, WhatsApp, zones de livraison…) côté navigateur. */
export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore doit être utilisé dans <StoreProvider>");
  return s;
}
