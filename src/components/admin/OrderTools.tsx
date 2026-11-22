"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Banknote, Check, Loader2, RotateCcw, StickyNote } from "lucide-react";
import { bulkOrderStatus, returnOrder, saveOrderNote, setOrderPaid } from "@/app/admin/actions";
import { ORDER_STATUSES, STATUS_LABELS } from "@/lib/order-status";

/** Note interne : visible seulement dans le back-office. */
export function OrderNote({ id, note }: { id: number; note: string }) {
  const [v, setV] = useState(note);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div>
      <label htmlFor="admin-note" className="mb-2 flex items-center gap-2 font-extrabold">
        <StickyNote className="size-4 text-muted" /> Note interne
      </label>
      <textarea
        id="admin-note"
        value={v}
        onChange={(e) => (setV(e.target.value), setSaved(false))}
        rows={3}
        placeholder="Ex. client rappelé à 15 h, livraison prévue demain matin."
        className="field text-sm"
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          disabled={pending || v === note}
          onClick={() =>
            start(async () => {
              const r = await saveOrderNote(id, v);
              setSaved(r.ok);
            })
          }
          className="h-9 rounded-btn bg-ink px-4 text-[13px] font-semibold text-white transition hover:bg-accent disabled:opacity-40"
        >
          Enregistrer la note
        </button>
        {pending && <Loader2 className="size-4 animate-spin text-muted" />}
        {saved && (
          <span className="flex items-center gap-1 text-[13px] font-semibold text-success">
            <Check className="size-4" /> Enregistrée
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs text-muted">Jamais montrée au client.</p>
    </div>
  );
}

/** Encaissement (argent récupéré auprès du livreur) et retour client. */
export function OrderMoney({ id, status, paidAt, returnedAt, isDemo }: { id: number; status: string; paidAt: string | null; returnedAt: string | null; isDemo: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const shipped = status === "expediee" || status === "livree";
  const fmt = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-extrabold">
          <Banknote className="size-4 text-muted" /> Encaissement
        </p>
        {returnedAt ? (
          <span className="rounded-full bg-surface px-3 py-1 text-[12.5px] font-semibold text-muted">Retournée le {fmt(returnedAt)}</span>
        ) : paidAt ? (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[12.5px] font-semibold text-success">Encaissé le {fmt(paidAt)}</span>
        ) : (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-[12.5px] font-semibold text-amber-800">{shipped ? "À encaisser" : "Pas encore livrée"}</span>
        )}
      </div>
      {!returnedAt && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending || isDemo || (!shipped && !paidAt)}
            onClick={() =>
              start(async () => {
                await setOrderPaid(id, !paidAt);
                router.refresh();
              })
            }
            className={`h-10 rounded-btn px-4 text-[13px] font-semibold transition disabled:opacity-40 ${paidAt ? "bg-white ring-1 ring-line hover:ring-ink/40" : "bg-success text-white hover:opacity-90"}`}
          >
            {paidAt ? "Annuler l'encaissement" : "Marquer comme encaissé"}
          </button>
          {shipped && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                confirm("Enregistrer un retour ? Les articles seront remis en stock.") &&
                start(async () => {
                  setError(null);
                  const r = await returnOrder(id);
                  if (!r.ok) setError(r.error);
                  router.refresh();
                })
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-btn px-4 text-[13px] font-semibold text-danger ring-1 ring-red-200 transition hover:bg-red-50"
            >
              <RotateCcw className="size-4" /> Enregistrer un retour
            </button>
          )}
          {pending && <Loader2 className="size-5 animate-spin self-center text-muted" />}
        </div>
      )}
      {isDemo && <p className="text-xs text-muted">Commande fictive : pas d&apos;encaissement.</p>}
      {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
    </div>
  );
}

/** Changement de statut groupé : agit sur les cases « ids » cochées (attribut form="bulk-orders"). */
export function OrdersBulkBar() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const boxes = () => [...document.querySelectorAll<HTMLInputElement>('input[name="ids"][form="bulk-orders"]')];
  return (
    <form
      id="bulk-orders"
      onChange={() => setCount(boxes().filter((b) => b.checked).length)}
      onSubmit={(e) => {
        e.preventDefault();
        const ids = boxes().filter((b) => b.checked).map((b) => Number(b.value));
        if (!ids.length || !status) return;
        if (status === "annulee" && !confirm(`Annuler ${ids.length} commande(s) ? Les articles seront remis en stock.`)) return;
        start(async () => {
          const r = await bulkOrderStatus(ids, status);
          setMsg(r.ok ? `${ids.length} commande(s) mise(s) à jour.` : r.error);
          boxes().forEach((b) => (b.checked = false));
          setCount(0);
          router.refresh();
        });
      }}
      className="mb-3 flex flex-wrap items-center gap-2 rounded-card bg-white px-4 py-2.5 text-[13px] ring-1 ring-line"
    >
      <label className="flex items-center gap-2 font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-[var(--accent)]"
          aria-label="Tout sélectionner"
          onChange={(e) => {
            boxes().forEach((b) => (b.checked = e.target.checked));
            setCount(e.target.checked ? boxes().length : 0);
          }}
        />
        {count ? `${count} sélectionnée(s)` : "Tout sélectionner"}
      </label>
      <span className="mx-1 h-5 w-px bg-line" />
      <select value={status} onChange={(e) => setStatus(e.target.value)} className="field !h-8 !w-auto !py-0 text-[13px]" aria-label="Nouveau statut">
        <option value="">Changer le statut…</option>
        {ORDER_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      <button disabled={pending || !count || !status} className="h-8 rounded-btn bg-ink px-3 font-semibold text-white transition hover:bg-accent disabled:opacity-40">
        Appliquer
      </button>
      {pending && <Loader2 className="size-4 animate-spin text-muted" />}
      {msg && <span className="ms-auto text-muted">{msg}</span>}
    </form>
  );
}
