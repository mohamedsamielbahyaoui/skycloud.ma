"use client";

import { useT } from "@/lib/i18n-client";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { SORTS, type Facet } from "@/lib/catalog-filter";

type Nav = { pending: boolean; update: (changes: Record<string, string | null>) => void; get: (k: string) => string | null; clearAll: () => void };
const NavCtx = createContext<Nav | null>(null);
const useNav = () => useContext(NavCtx)!;

/** Les filtres vivent dans l'URL : une page filtrée se partage et se retrouve avec « Précédent ». */
export function ListingShell({ children, keep = [] }: { children: React.ReactNode; keep?: string[] }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, setPending] = useState(false);

  // Navigation classique (page servie depuis la mémoire Cloudflare, voir cf-worker.ts) en gardant la position dans la page
  const go = (url: string) => {
    setPending(true);
    try {
      sessionStorage.setItem("listing:scroll", JSON.stringify({ url, y: window.scrollY }));
    } catch {}
    window.location.assign(url);
  };
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("listing:scroll") ?? "null");
      if (saved && saved.url === location.pathname + location.search) {
        sessionStorage.removeItem("listing:scroll");
        window.scrollTo(0, saved.y);
      }
    } catch {}
  }, []);

  const nav: Nav = {
    pending,
    get: (k) => sp.get(k),
    update(changes) {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(changes)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      next.delete("page");
      go(`${pathname}${next.size ? `?${next}` : ""}`);
    },
    clearAll() {
      const next = new URLSearchParams();
      for (const k of ["q", "tri", ...keep]) if (sp.get(k)) next.set(k, sp.get(k)!);
      go(`${pathname}${next.size ? `?${next}` : ""}`);
    },
  };
  return <NavCtx.Provider value={nav}>{children}</NavCtx.Provider>;
}

export function PendingArea({ children }: { children: React.ReactNode }) {
  const { pending } = useNav();
  return <div className={`transition-opacity duration-200 ${pending ? "pointer-events-none opacity-50" : ""}`}>{children}</div>;
}

export function SortSelect() {
  const t = useT();
  const nav = useNav();
  return (
    <label className="relative flex h-11 items-center rounded-btn border border-line bg-white ps-3.5 text-[13.5px] transition hover:border-ink/30">
      <span className="text-muted">{t("Trier :")}</span>
      <select value={nav.get("tri") ?? "pertinence"} onChange={(e) => nav.update({ tri: e.target.value === "pertinence" ? null : e.target.value })} className="h-full cursor-pointer appearance-none bg-transparent ps-1.5 pe-9 font-semibold outline-none">
        {SORTS.map((s) => (
          <option key={s.key} value={s.key}>
            {t(s.label)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute end-3 size-4 text-muted" />
    </label>
  );
}

function CheckRow({ checked, label, count, onChange }: { checked: boolean; label: string; count?: number; onChange: () => void }) {
  return (
    <label className="group flex cursor-pointer items-center gap-2.5 py-1.5 text-[14px]">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span className={`grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${checked ? "border-accent bg-accent text-on-accent" : "border-[#c5cbcd] bg-white group-hover:border-ink"}`}>
        {checked && <Check className="size-3" strokeWidth={3.5} />}
      </span>
      <span className={`min-w-0 flex-1 truncate ${checked ? "font-semibold" : ""}`}>{label}</span>
      {count !== undefined && <span className="tabular text-xs text-muted">{count}</span>}
    </label>
  );
}

function Group({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-line py-4 last:border-0">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-start text-[13px] font-bold uppercase tracking-[0.08em]" aria-expanded={open}>
        {title} <ChevronDown className={`size-4 text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="pt-2.5">{children}</div>
        </div>
      </div>
    </div>
  );
}

export type FilterData = {
  categories?: Facet[]; // uniquement sur /boutique et /recherche
  brands: Facet[];
  specs: { key: string; values: Facet[] }[];
  priceRange: { min: number; max: number } | null;
  hasPromo: boolean;
};

function PriceInputs({ range }: { range: { min: number; max: number } }) {
  const t = useT();
  const nav = useNav();
  const [min, setMin] = useState(nav.get("min") ?? "");
  const [max, setMax] = useState(nav.get("max") ?? "");
  const urlMin = nav.get("min") ?? "";
  const urlMax = nav.get("max") ?? "";
  useEffect(() => {
    setMin(urlMin);
    setMax(urlMax);
  }, [urlMin, urlMax]);
  const apply = () => nav.update({ min: min || null, max: max || null });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="flex items-center gap-2"
    >
      <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} onBlur={apply} placeholder={`${range.min}`} aria-label={t("Prix minimum en dirhams")} className="field !h-10 !px-3 text-sm" />
      <span className="text-muted">–</span>
      <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} onBlur={apply} placeholder={`${range.max}`} aria-label={t("Prix maximum en dirhams")} className="field !h-10 !px-3 text-sm" />
      <span className="text-xs font-semibold text-muted">DH</span>
      <button type="submit" className="sr-only">
        {t("Appliquer")}
      </button>
    </form>
  );
}

function FiltersBody({ data }: { data: FilterData }) {
  const t = useT();
  const nav = useNav();
  const list = (k: string, sep: string) => (nav.get(k) ?? "").split(sep).filter(Boolean);
  const toggle = (k: string, v: string, sep: string) => {
    const cur = list(k, sep);
    nav.update({ [k]: (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(sep) || null });
  };
  return (
    <div>
      {data.categories && data.categories.length > 1 && (
        <Group title={t("Catégorie")}>
          {data.categories.map((c) => (
            <CheckRow key={c.value} label={c.label} count={c.count} checked={nav.get("rayon") === c.value} onChange={() => nav.update({ rayon: nav.get("rayon") === c.value ? null : c.value })} />
          ))}
        </Group>
      )}
      {data.priceRange && data.priceRange.max > data.priceRange.min && (
        <Group title={t("Prix")}>
          <PriceInputs range={data.priceRange} />
        </Group>
      )}
      {data.brands.length > 1 && (
        <Group title={t("Marque")}>
          <div className="max-h-64 overflow-y-auto pe-1">
            {data.brands.map((b) => (
              <CheckRow key={b.value} label={b.label} count={b.count} checked={list("marque", ",").includes(b.value)} onChange={() => toggle("marque", b.value, ",")} />
            ))}
          </div>
        </Group>
      )}
      {data.specs.map((s) => (
        <Group key={s.key} title={s.key} defaultOpen={false}>
          {s.values.map((v) => (
            <CheckRow key={v.value} label={v.label} count={v.count} checked={list(`c.${s.key}`, "|").includes(v.value)} onChange={() => toggle(`c.${s.key}`, v.value, "|")} />
          ))}
        </Group>
      ))}
      <Group title={t("Disponibilité")}>
        <CheckRow label={t("En stock uniquement")} checked={nav.get("stock") === "1"} onChange={() => nav.update({ stock: nav.get("stock") === "1" ? null : "1" })} />
        {data.hasPromo && <CheckRow label={t("En promotion")} checked={nav.get("promo") === "1"} onChange={() => nav.update({ promo: nav.get("promo") === "1" ? null : "1" })} />}
      </Group>
    </div>
  );
}

export function FiltersSidebar({ data }: { data: FilterData }) {
  const t = useT();
  return (
    <aside className="hidden lg:block" aria-label={t("Filtres")}>
      <div className="sticky top-[150px] max-h-[calc(100vh-170px)] overflow-y-auto rounded-card bg-white shadow-soft px-5">
        <FiltersBody data={data} />
      </div>
    </aside>
  );
}

export function FiltersMobile({ data, activeCount, total }: { data: FilterData; activeCount: number; total: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const nav = useNav();
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button onClick={() => setOpen(true)} className="flex h-11 items-center gap-2 rounded-btn border border-line bg-white px-4 text-[13.5px] font-semibold">
        <SlidersHorizontal className="size-4" /> {t("Filtres")}
        {activeCount > 0 && <span className="tabular grid size-5 place-items-center rounded-full bg-accent text-[11px] text-on-accent">{activeCount}</span>}
      </button>
      <div className={`fixed inset-0 z-[60] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
        <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-ink/45 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
        <div role="dialog" aria-label={t("Filtres")} className={`absolute inset-x-0 bottom-0 flex max-h-[86vh] flex-col rounded-t-[24px] bg-white transition-transform duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? "translate-y-0" : "translate-y-full"}`}>
          <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-lg font-bold">{t("Filtres")}</h2>
            <button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-surface" aria-label={t("Fermer les filtres")}>
              <X className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5">
            <FiltersBody data={data} />
          </div>
          <div className="flex shrink-0 gap-2 border-t border-line p-4">
            <button onClick={nav.clearAll} className="h-12 flex-1 rounded-btn border border-line text-sm font-semibold">
              {t("Effacer")}
            </button>
            <button onClick={() => setOpen(false)} className="h-12 flex-[2] rounded-btn bg-accent text-sm font-bold text-on-accent">
              {t("Voir {n} produit(s)", { n: total })}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ActiveChips({ chips }: { chips: { label: string; param: string; value?: string; sep?: string }[] }) {
  const t = useT();
  const nav = useNav();
  if (!chips.length) return null;
  return (
    <ul className="mb-4 flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <li key={`${c.param}-${c.value ?? ""}`}>
          <button
            onClick={() => {
              if (c.value && c.sep) {
                const rest = (nav.get(c.param) ?? "").split(c.sep).filter((x) => x && x !== c.value);
                nav.update({ [c.param]: rest.join(c.sep) || null });
              } else nav.update({ [c.param]: null });
            }}
            className="group flex h-8 items-center gap-1.5 rounded-full bg-accent-soft ps-3 pe-2 text-[12.5px] font-semibold text-accent-ink transition hover:bg-accent hover:text-on-accent"
          >
            {c.label} <X className="size-3.5" />
          </button>
        </li>
      ))}
      <li>
        <button onClick={nav.clearAll} className="link-underline px-1 text-[12.5px] font-semibold text-muted hover:text-ink">
          {t("Tout effacer")}
        </button>
      </li>
    </ul>
  );
}
