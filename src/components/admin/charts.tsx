/** Graphiques simples du back-office (barres en CSS, couleur de la boutique). */
import Link from "next/link";
import { PERIODS } from "@/lib/analytics";

export function PeriodTabs({ base, value }: { base: string; value: number }) {
  return (
    <div className="flex gap-1 rounded-btn bg-white p-1 ring-1 ring-line" role="tablist" aria-label="Période">
      {PERIODS.map(([d, label]) => (
        <Link
          key={d}
          href={`${base}?periode=${d}`}
          aria-selected={value === d}
          role="tab"
          className={`rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition ${value === d ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

/** Barres horizontales : libellé, barre, valeur. */
export function HBars({ items, format = (v) => String(v), empty }: { items: { label: string; value: number; sub?: string }[]; format?: (v: number) => string; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate font-medium">{i.label}</span>
            <span className="tabular shrink-0 font-semibold">
              {format(i.value)}
              {i.sub && <span className="ms-1.5 font-normal text-muted">{i.sub}</span>}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(3, (i.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Colonnes verticales (heures, jours, évolution). */
export function VBars({ values, labels, format = (v) => String(v), height = 140, every = 1 }: { values: number[]; labels: string[]; format?: (v: number) => string; height?: number; every?: number }) {
  const max = Math.max(1, ...values);
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {values.map((v, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end">
            <div className={`w-full rounded-t-[4px] transition ${v ? "bg-accent group-hover:bg-accent-hover" : "bg-surface"}`} style={{ height: `${Math.max(v ? 6 : 3, (v / max) * 100)}%` }} />
            <span className="tabular pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
              {labels[i]} · {format(v)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px] text-[10.5px] text-muted">
        {labels.map((l, i) => (
          <span key={i} className="flex-1 truncate text-center">
            {i % every === 0 ? l : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "warn" }) {
  return (
    <div className="rounded-card bg-white p-5 ring-1 ring-line">
      <p className="text-[13px] text-muted">{label}</p>
      <p className={`tabular font-display mt-2 text-[26px] font-extrabold leading-none tracking-tight ${tone === "warn" ? "text-amber-700" : tone === "good" ? "text-success" : ""}`}>{value}</p>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
