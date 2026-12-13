"use client";

/**
 * Panier côté navigateur (localStorage). Les prix affichés sont indicatifs :
 * le serveur recalcule tout depuis la base au moment de la commande.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MAX_QTY_PER_LINE } from "./order-limits";

export type CartLine = { slug: string; name: string; price: number; image: string | null; qty: number; stock?: number };
export type CartFresh = { slug: string; name: string; price: number; image: string | null; stock: number; available: boolean };

type CartCtx = {
  ready: boolean;
  lines: CartLine[];
  count: number;
  subtotal: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  bump: number; // change à chaque ajout (animation du compteur)
  add: (line: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
  sync: (fresh: CartFresh[]) => string[]; // renvoie les produits retirés car indisponibles
};

const KEY = "cart:v2";
const Ctx = createContext<CartCtx | null>(null);
const clamp = (n: number, max = MAX_QTY_PER_LINE) => Math.max(1, Math.min(max, Math.floor(n) || 1));

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const ref = useRef(lines);
  ref.current = lines;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines(JSON.parse(raw));
    } catch {}
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setLines(e.newValue ? JSON.parse(e.newValue) : []);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persist = useCallback((next: CartLine[]) => {
    setLines(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const value = useMemo<CartCtx>(
    () => ({
      ready,
      lines,
      open,
      setOpen,
      bump,
      count: lines.reduce((a, l) => a + l.qty, 0),
      subtotal: lines.reduce((a, l) => a + l.qty * l.price, 0),
      add(line, qty = 1) {
        const cur = ref.current;
        const max = line.stock && line.stock > 0 ? Math.min(MAX_QTY_PER_LINE, line.stock) : MAX_QTY_PER_LINE;
        const existing = cur.find((l) => l.slug === line.slug);
        persist(
          existing
            ? cur.map((l) => (l.slug === line.slug ? { ...l, ...line, qty: clamp(l.qty + qty, max) } : l))
            : [...cur, { ...line, qty: clamp(qty, max) }],
        );
        setBump((b) => b + 1);
        setOpen(true);
      },
      setQty: (slug, qty) =>
        persist(ref.current.map((l) => (l.slug === slug ? { ...l, qty: clamp(qty, l.stock && l.stock > 0 ? Math.min(MAX_QTY_PER_LINE, l.stock) : MAX_QTY_PER_LINE) } : l))),
      remove: (slug) => persist(ref.current.filter((l) => l.slug !== slug)),
      clear: () => persist([]),
      sync(fresh) {
        const map = new Map(fresh.map((f) => [f.slug, f]));
        const removed: string[] = [];
        const next: CartLine[] = [];
        for (const l of ref.current) {
          const f = map.get(l.slug);
          if (!f || !f.available || f.stock <= 0) {
            removed.push(l.name);
            continue;
          }
          next.push({ slug: l.slug, name: f.name, price: f.price, image: f.image, stock: f.stock, qty: clamp(l.qty, Math.min(MAX_QTY_PER_LINE, f.stock)) });
        }
        if (JSON.stringify(next) !== JSON.stringify(ref.current)) persist(next);
        return removed;
      },
    }),
    [lines, ready, open, bump, persist],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart doit être utilisé dans <CartProvider>");
  return ctx;
}
