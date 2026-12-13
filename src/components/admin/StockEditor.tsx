"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Check, Loader2, Minus, Plus, Search } from "lucide-react";
import { saveStockLevels } from "@/app/admin/actions";

type Row = { id: number; name: string; sku: string; image: string | null; stock: number; threshold: number; active: boolean };

/** Quantités modifiables dans le tableau, enregistrées en une fois avec un motif (réception ou ajustement). */
export function StockEditor({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [edits, setEdits] = useState<Record<number, number>>({});
  const [reason, setReason] = useState<"reception" | "ajustement">("reception");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const val = (r: Row) => edits[r.id] ?? r.stock;
  const setVal = (r: Row, v: number) =>
    setEdits((e) => {
      const n = { ...e };
      const x = Math.max(0, Math.min(100000, Math.round(v || 0)));
      if (x === r.stock) delete n[r.id];
      else n[r.id] = x;
      return n;
    });
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => (!onlyLow || val(r) <= r.threshold) && (!t || `${r.name} ${r.sku}`.toLowerCase().includes(t)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, onlyLow, edits]);
  const changed = Object.keys(edits).length;

  function save() {
    setMsg(null);
    start(async () => {
      const r = await saveStockLevels(
        Object.entries(edits).map(([id, stock]) => ({ id: Number(id), stock })),
        reason,
        note,
      );
      if (r.ok) {
        setMsg({ ok: true, text: `${changed} quantité(s) enregistrée(s).` });
        setEdits({});
        setNote("");
        router.refresh();
      } else setMsg({ ok: false, text: r.error });
    });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Produit, référence…" className="field !h-10 !pl-10 text-sm" aria-label="Rechercher" />
        </div>
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-btn bg-white px-3.5 text-[13px] font-semibold ring-1 ring-line">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Sous le seuil d&apos;alerte
        </label>
      </div>

      <div className="overflow-x-auto rounded-card bg-white ring-1 ring-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-line text-left text-[11.5px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-3 font-bold">Produit</th>
              <th className="px-3 py-3 text-center font-bold">Seuil</th>
              <th className="px-3 py-3 text-center font-bold">État</th>
              <th className="px-5 py-3 text-right font-bold">Quantité</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((r) => {
              const v = val(r);
              const st = v <= 0 ? ["Rupture", "bg-red-50 text-danger"] : v <= r.threshold ? ["Stock limité", "bg-accent-soft text-accent-ink"] : ["En stock", "bg-emerald-50 text-success"];
              return (
                <tr key={r.id} className={`${edits[r.id] !== undefined ? "bg-accent-soft/60" : ""} ${r.active ? "" : "opacity-60"}`}>
                  <td className="px-5 py-2.5">
                    <span className="flex items-center gap-3">
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-[10px] bg-surface">{r.image && <img src={r.image} alt="" className="size-full object-contain p-1 mix-blend-multiply" />}</span>
                      <span className="min-w-0">
                        <span className="line-clamp-1 font-semibold">{r.name}</span>
                        <span className="text-xs text-muted">{r.sku || "—"}</span>
                      </span>
                    </span>
                  </td>
                  <td className="tabular px-3 py-2.5 text-center text-muted">{r.threshold}</td>
                  <td className="px-3 py-2.5 text-center">
                    <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${st[1]}`}>{st[0]}</span>
                  </td>
                  <td className="px-5 py-2.5">
                    <span className="ms-auto flex w-fit items-center gap-1">
                      <button type="button" onClick={() => setVal(r, v - 1)} className="grid size-8 place-items-center rounded-btn ring-1 ring-line transition hover:ring-ink/40" aria-label="Retirer 1">
                        <Minus className="size-3.5" />
                      </button>
                      <input value={v} onChange={(e) => setVal(r, Number(e.target.value))} inputMode="numeric" className="field tabular !h-8 !w-16 !px-2 text-center text-sm" aria-label={`Quantité de ${r.name}`} />
                      <button type="button" onClick={() => setVal(r, v + 1)} className="grid size-8 place-items-center rounded-btn ring-1 ring-line transition hover:ring-ink/40" aria-label="Ajouter 1">
                        <Plus className="size-3.5" />
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!shown.length && <p className="px-5 py-12 text-center text-sm text-muted">Aucun produit pour ce filtre.</p>}
      </div>

      <div className={`sticky bottom-3 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-card bg-white/95 p-3 shadow-pop ring-1 ring-line backdrop-blur transition ${changed || msg ? "" : "pointer-events-none translate-y-2 opacity-0"}`}>
        <span className="px-2 text-[13.5px] font-semibold">{changed} modification(s)</span>
        <select value={reason} onChange={(e) => setReason(e.target.value as "reception" | "ajustement")} className="field !h-10 !w-auto text-sm" aria-label="Motif">
          <option value="reception">Réception fournisseur</option>
          <option value="ajustement">Ajustement / inventaire</option>
        </select>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (facultatif)" maxLength={200} className="field !h-10 min-w-[160px] flex-1 text-sm" aria-label="Note" />
        <button type="button" onClick={() => setEdits({})} disabled={!changed || pending} className="h-10 rounded-btn px-4 text-[13.5px] font-semibold ring-1 ring-line disabled:opacity-40">
          Annuler
        </button>
        <button type="button" onClick={save} disabled={!changed || pending} className="inline-flex h-10 items-center gap-2 rounded-btn bg-accent px-5 text-sm font-bold text-on-accent transition hover:bg-accent-hover disabled:opacity-40">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Enregistrer
        </button>
        {msg && <span className={`w-full px-2 text-[13px] font-medium ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</span>}
      </div>
    </div>
  );
}
