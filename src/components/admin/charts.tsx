/** Graphiques simples du back-office (barres en CSS, couleur de la boutique). */
import Link from "@/components/PlainLink";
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

/** Colonnes verticales (jours, semaines) : 24 px au plus, infobulle au survol et au clavier, dates lisibles. */
export function VBars({ values, labels, format = (v) => String(v), height = 140, every = 1 }: { values: number[]; labels: string[]; format?: (v: number) => string; height?: number; every?: number }) {
  const max = Math.max(1, ...values);
  return (
    <div className="pb-6">
      <div className="flex items-end gap-[2px]" style={{ height }}>
        {values.map((v, i) => (
          <div key={i} tabIndex={0} aria-label={`${labels[i]} : ${format(v)}`} className="group relative flex h-full flex-1 items-end justify-center outline-none">
            <div className={`w-full max-w-6 rounded-t-[4px] transition ${v ? "bg-accent group-hover:bg-accent-hover group-focus-visible:bg-accent-hover" : "bg-surface"}`} style={{ height: `${Math.max(v ? 6 : 3, (v / max) * 100)}%` }} />
            <span className={`tabular pointer-events-none absolute -top-7 z-10 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100 ${i < values.length / 5 ? "left-0" : i >= (values.length * 4) / 5 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
              {labels[i]} · {format(v)}
            </span>
            {i % every === 0 && (
              <span aria-hidden="true" className="absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap text-[10.5px] text-muted">
                {labels[i].replace("sem. du ", "")}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "warn" }) {
  return (
    <div className="rounded-card bg-white p-5 ring-1 ring-line">
      <p className="text-[13px] text-muted">{label}</p>
      <p className={`tabular font-display mt-2 text-[26px] font-extrabold leading-none tracking-tight ${tone === "warn" ? "text-accent-ink" : tone === "good" ? "text-success" : ""}`}>{value}</p>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Mini-courbe des tuiles : 12 points en gris, le point actuel dans la couleur de la boutique. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 84, h = 28, max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 6) + 3, h - 3 - (v / max) * (h - 6)] as const);
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={w} height={h} className="shrink-0 overflow-visible" aria-hidden="true">
      <polyline points={pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} fill="none" stroke="#b5bcc0" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={3.5} fill="var(--accent)" stroke="#fff" strokeWidth={1.5} />
    </svg>
  );
}

/**
 * Tuile chiffre clé : libellé, valeur, variation par rapport à la période précédente et tendance.
 * `upIsGood` = false pour un indicateur qui doit baisser (taux d'annulation).
 */
export function StatTile({ label, value, change, versus, trend, upIsGood = true, hint, points = false }: { label: string; value: string; change?: number | null; versus?: string; trend?: number[]; upIsGood?: boolean; hint?: string; points?: boolean }) {
  const has = change != null && Number.isFinite(change);
  const up = has && change! > 0.005;
  const down = has && change! < -0.005;
  const good = (up && upIsGood) || (down && !upIsGood);
  const bad = (down && upIsGood) || (up && !upIsGood);
  return (
    <div className="rounded-card bg-white p-5 ring-1 ring-line">
      <p className="text-[13px] text-muted">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="font-display text-[26px] font-extrabold leading-none tracking-tight">{value}</p>
        {trend && <Sparkline values={trend} />}
      </div>
      {has ? (
        <p className={`mt-2 text-xs font-semibold ${good ? "text-success" : bad ? "text-danger" : "text-muted"}`}>
          <span aria-hidden="true">{up ? "▲" : down ? "▼" : "■"}</span> {up ? "+" : ""}
          {Math.round(change! * 100)}{points ? " pts" : " %"}<span className="font-normal text-muted"> {versus}</span>
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted">{hint ?? "Pas de période précédente à comparer"}</p>
      )}
    </div>
  );
}

/** Couleurs fixes des statuts (palette catégorielle validée ; légende et parts toujours écrites). */
export const STATUS_COLORS: Record<string, { bg: string; ink: string }> = {
  nouvelle: { bg: "#2a78d6", ink: "#ffffff" },
  confirmee: { bg: "#eb6834", ink: "#ffffff" },
  expediee: { bg: "#1baf7a", ink: "#ffffff" },
  livree: { bg: "#eda100", ink: "#0b0b0b" },
  annulee: { bg: "#e87ba4", ink: "#ffffff" },
};

/** Barre segmentée : un tout découpé en parts (≤ 6), part écrite dans le bloc quand elle tient, légende complète. */
export function SegmentedBar({ parts, unit = "commande" }: { parts: { key: string; label: string; value: number; color: { bg: string; ink: string } }[]; unit?: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return <p className="py-6 text-center text-sm text-muted">Aucune commande sur la période.</p>;
  const pct = (v: number) => Math.round((v / total) * 100);
  return (
    <div>
      <div className="flex h-7 gap-[2px]" role="img" aria-label={parts.filter((p) => p.value).map((p) => `${p.label} ${p.value} (${pct(p.value)} %)`).join(", ")}>
        {parts.filter((p) => p.value).map((p) => (
          <div
            key={p.key}
            title={`${p.label} : ${p.value} ${unit}${p.value > 1 ? "s" : ""} (${pct(p.value)} %)`}
            className="flex min-w-[3px] items-center whitespace-nowrap rounded-[4px] px-2 text-[12px] font-bold"
            style={{ width: `${(p.value / total) * 100}%`, background: p.color.bg, color: p.color.ink }}
          >
            {p.value / total >= 0.15 ? `${pct(p.value)} %` : ""}
          </div>
        ))}
      </div>
      <ul className="mt-4 grid gap-x-4 gap-y-2 text-[13px] sm:grid-cols-2">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color.bg }} aria-hidden="true" />
            <span className="flex-1 truncate">{p.label}</span>
            <span className="tabular font-semibold">{p.value}</span>
            <span className="tabular w-10 text-right text-muted">{pct(p.value)} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const DAY_NAMES = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

/** Carte de chaleur jour × heure : une seule teinte, du clair (peu) au foncé (beaucoup). */
export function Heatmap({ matrix }: { matrix: number[][] }) {
  const max = Math.max(0, ...matrix.flat());
  if (!max) return <p className="py-6 text-center text-sm text-muted">Les habitudes de commande apparaîtront avec les commandes.</p>;
  const STEPS = [16, 34, 52, 72, 92];
  const shade = (v: number) => (v ? `color-mix(in oklab, var(--accent) ${STEPS[Math.min(4, Math.floor((v / max) * 5 - 1e-9))]}%, white)` : "var(--color-surface)");
  let peak = { d: 0, h: 0, v: -1 };
  matrix.forEach((row, d) => row.forEach((v, h) => v > peak.v && (peak = { d, h, v })));
  return (
    <div>
      <p className="mb-4 text-[13px] text-muted">
        Pic d&apos;activité : <strong className="text-ink">{DAY_NAMES[peak.d].toLowerCase()} vers {peak.h} h</strong> ({peak.v} commande{peak.v > 1 ? "s" : ""}).
      </p>
      <div className="overflow-x-auto">
        <div className="grid min-w-[560px] gap-[2px]" style={{ gridTemplateColumns: "44px repeat(24, minmax(0, 1fr))" }} role="img" aria-label={`Commandes par jour et par heure. Pic le ${DAY_NAMES[peak.d].toLowerCase()} vers ${peak.h} h.`}>
          {matrix.map((row, d) => (
            <div key={d} className="contents">
              <span className="pr-2 text-right text-[11px] leading-[22px] text-muted">{DAY_NAMES[d].slice(0, 3)}</span>
              {row.map((v, h) => (
                <span key={h} title={`${DAY_NAMES[d]} ${h} h : ${v} commande${v > 1 ? "s" : ""}`} className="h-[22px] rounded-[3px] transition hover:ring-2 hover:ring-ink/40" style={{ background: shade(v) }} />
              ))}
            </div>
          ))}
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="pt-1 text-center text-[10.5px] text-muted">
              {h % 3 === 0 ? `${h}h` : ""}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted" aria-hidden="true">
        Moins
        {STEPS.map((s) => (
          <span key={s} className="size-3 rounded-[3px]" style={{ background: `color-mix(in oklab, var(--accent) ${s}%, white)` }} />
        ))}
        Plus
      </div>
    </div>
  );
}
