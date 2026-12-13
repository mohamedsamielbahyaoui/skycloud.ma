"use client";
import { useT } from "@/lib/i18n-client";

import Image from "next/image";
import Link from "@/components/PlainLink";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { normalize } from "@/lib/catalog-filter";
import { priceLabel } from "@/lib/format";

export type SearchItem = { slug: string; name: string; brand: string; category: string;
  sku?: string; price: number; image: string | null };
type Shortcut = { href: string; label: string };

// Liste des produits pour les suggestions : chargée une seule fois, au premier usage de la recherche
// (avant, elle était recopiée dans chaque page ; voir src/app/search-index.json/route.ts)
let indexPromise: Promise<SearchItem[]> | null = null;
function loadIndex() {
  indexPromise ??= fetch("/search-index.json")
    .then((r) => (r.ok ? (r.json() as Promise<SearchItem[]>) : []))
    .catch(() => {
      indexPromise = null; // nouvel essai au prochain usage
      return [];
    });
  return indexPromise;
}

/** Recherche avec suggestions instantanées (clavier : ↑ ↓ Entrée Échap). */
export function SearchBox({ shortcuts, className = "", inputId }: { shortcuts: Shortcut[]; className?: string; inputId?: string }) {
  const t = useT();
  const [index, setIndex] = useState<SearchItem[]>([]);
  const wantIndex = () => void loadIndex().then(setIndex);
  const autoId = useId();
  const id = inputId ?? autoId;
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLFormElement>(null);

  const results = useMemo(() => {
    const terms = normalize(q.trim()).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return index
      .map((it) => {
        const name = normalize(it.name);
        const hay = `${name} ${normalize(it.brand)} ${normalize(it.category)} ${normalize(it.sku ?? "")}`;
        if (!terms.every((t) => hay.includes(t))) return null;
        return { it, score: terms.reduce((a, t) => a + (name.startsWith(t) ? 3 : name.includes(t) ? 2 : 1), 0) };
      })
      .filter((x) => x !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.it);
  }, [q, index]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  function go(href: string) {
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
    window.location.assign(href);
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (active >= 0 && results[active]) go(`/produit/${results[active].slug}`);
    else if (q.trim()) go(`/recherche?q=${encodeURIComponent(q.trim())}`);
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === "Escape") setOpen(false);
  }

  const typed = q.trim().length > 0;

  return (
    <form ref={wrap} role="search" onSubmit={submit} className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        {t("Rechercher un produit")}
      </label>
      <div className={`flex h-11 items-center rounded-full border bg-surface md:h-12 ps-4 pe-1.5 transition-all duration-200 ${open ? "border-accent bg-white shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_13%,transparent)]" : "border-transparent hover:border-line"}`}>
        <Search className={`size-[19px] shrink-0 transition-colors ${open ? "text-accent" : "text-muted"}`} aria-hidden />
        <input
          id={id}
          type="search"
          autoComplete="off"
          value={q}
          placeholder={t("Rechercher un produit, une marque…")}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          onChange={(e) => {
            setQ(e.target.value);
            wantIndex();
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            wantIndex();
            setOpen(true);
          }}
          onKeyDown={onKey}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        />
        {q && (
          <button type="button" onClick={() => setQ("")} className="grid size-8 place-items-center rounded-full text-muted transition hover:bg-line/70 hover:text-ink" aria-label={t("Effacer la recherche")}>
            <X className="size-4" />
          </button>
        )}
        <button type="submit" className="ms-1 hidden h-9 items-center rounded-btn bg-ink px-4 text-[13px] font-semibold text-white transition hover:bg-accent sm:flex">
          {t("Rechercher")}
        </button>
      </div>

      {open && (
        <div id={`${id}-list`} className="absolute inset-x-0 top-[calc(100%+8px)] z-50 origin-top animate-fade-in overflow-hidden rounded-card bg-white shadow-soft shadow-pop">
          {!typed ? (
            <div className="p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">{t("Catégories populaires")}</p>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {shortcuts.map((s) => (
                  <li key={s.href}>
                    <Link href={s.href} onClick={() => setOpen(false)} className="block rounded-full bg-surface px-3.5 py-1.5 text-[13px] font-medium transition hover:bg-accent-soft hover:text-accent-ink">
                      {s.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : results.length ? (
            <>
              <ul role="listbox" className="py-2">
                {results.map((r, i) => (
                  <li key={r.slug} id={`${id}-${i}`} role="option" aria-selected={i === active}>
                    <Link href={`/produit/${r.slug}`} onClick={() => setOpen(false)} className={`flex items-center gap-3 px-4 py-2 transition-colors ${i === active ? "bg-surface" : "hover:bg-surface"}`}>
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-btn bg-surface">
                        {r.image && <Image src={r.image} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{r.name}</span>
                        <span className="block text-xs text-muted">{r.category}</span>
                      </span>
                      <span className="tabular text-sm font-bold">{priceLabel(r.price)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <button type="submit" className="flex w-full items-center justify-between border-t border-line px-4 py-3 text-[13px] font-semibold text-accent transition hover:bg-accent-soft">
                Voir tous les résultats pour « {q.trim()} » <ArrowRight className="size-4" />
              </button>
            </>
          ) : (
            <p className="px-4 py-6 text-sm text-muted">
              {t("Aucun produit ne correspond à « {q} ». Essayez un autre mot ou parcourez les catégories.", { q: q.trim() })}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
