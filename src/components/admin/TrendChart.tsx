"use client";

/**
 * Courbe d'évolution (une seule série) : aire légère, ligne de 2 px, repère vertical qui suit le pointeur,
 * infobulle, navigation au clavier (flèches) et tableau des données.
 */
import { useEffect, useRef, useState } from "react";

type Point = { label: string; value: number };
type Unit = "dh" | "count";

const fmtFull = (v: number, unit: Unit) =>
  unit === "dh" ? `${Math.round(v).toLocaleString("fr-FR")} DH` : `${Math.round(v).toLocaleString("fr-FR")} commande${Math.round(v) > 1 ? "s" : ""}`;
const fmtTick = (v: number) => (v >= 10000 ? `${(v / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k` : Math.round(v).toLocaleString("fr-FR"));

/** Graduations « rondes » : 1, 2, 2,5 ou 5 × 10^n. */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

export function TrendChart({ points, unit, height = 220, ariaLabel }: { points: Point[]; unit: Unit; height?: number; ariaLabel: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = { l: 46, r: 14, t: 14, b: 26 };
  const ticks = niceTicks(Math.max(0, ...points.map((p) => p.value)));
  const top = ticks[ticks.length - 1] || 1;
  const w = Math.max(0, width - pad.l - pad.r);
  const h = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length > 1 ? (i / (points.length - 1)) * w : w / 2);
  const y = (v: number) => pad.t + h - (v / top) * h;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const area = points.length ? `${line}L${x(points.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z` : "";
  // Étiquettes de l'axe horizontal espacées d'au moins 64 px, toujours la première et la dernière
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.min(7, Math.floor(w / 64)))));
  const xLabels = points.map((_, i) => i).filter((i) => i % every === 0 && points.length - 1 - i >= every * 0.75).concat(points.length - 1);

  const locate = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || points.length === 0) return;
    const i = Math.round(((clientX - r.left - pad.l) / Math.max(1, w)) * (points.length - 1));
    setActive(Math.max(0, Math.min(points.length - 1, i)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActive((a) => Math.max(0, Math.min(points.length - 1, (a ?? points.length - 1) + (e.key === "ArrowRight" ? 1 : -1))));
    } else if (e.key === "Escape") setActive(null);
  };

  const a = active != null ? points[active] : null;
  const last = points.length - 1;
  return (
    <div>
      <div
        ref={box}
        className="relative touch-pan-y outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-accent/40"
        style={{ height }}
        tabIndex={0}
        role="img"
        aria-label={`${ariaLabel}. Flèches gauche et droite pour parcourir les valeurs.`}
        onPointerMove={(e) => locate(e.clientX)}
        onPointerDown={(e) => locate(e.clientX)}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive((v) => v ?? last)}
        onBlur={() => setActive(null)}
        onKeyDown={onKey}
      >
        {width > 0 && (
          <svg width={width} height={height} className="block overflow-visible" aria-hidden="true">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#c9ced1" : "#eceef0"} strokeWidth={1} />
                <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                  {fmtTick(t)}
                </text>
              </g>
            ))}
            {xLabels.map((i) => (
              <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"} className="fill-muted text-[11px]">
                {points[i].label.replace("sem. du ", "")}
              </text>
            ))}
            <path d={area} fill="var(--accent)" fillOpacity={0.1} />
            <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {active != null && <line x1={x(active)} x2={x(active)} y1={pad.t} y2={pad.t + h} stroke="#9aa3a7" strokeWidth={1} />}
            {points.length > 0 && (
              <circle cx={x(active ?? last)} cy={y(points[active ?? last].value)} r={4.5} fill="var(--accent)" stroke="#fff" strokeWidth={2} />
            )}
          </svg>
        )}
        {a && active != null && width > 0 && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-white shadow-pop"
            style={{ left: Math.min(Math.max(x(active), 70), width - 70), top: Math.max(0, y(a.value) - 58) }}
          >
            <p className="text-[13px] font-bold">{fmtFull(a.value, unit)}</p>
            <p className="text-[11.5px] text-white/70">{a.label}</p>
          </div>
        )}
      </div>
      <details className="mt-2 text-[13px]">
        <summary className="cursor-pointer text-muted hover:text-ink">Voir les données</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg ring-1 ring-line">
          <table className="w-full text-left">
            <tbody>
              {points.map((p) => (
                <tr key={p.label} className="border-b border-line last:border-0">
                  <td className="px-3 py-1.5 text-muted">{p.label}</td>
                  <td className="tabular px-3 py-1.5 text-right font-semibold">{fmtFull(p.value, unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
