"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Copy, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { deletePromo, savePromo, togglePromo } from "@/app/admin/actions";
import { promoLabel, promoStatus, type PromoCode } from "@/lib/promo";
import { Label } from "./ProductForm";

type Cat = { slug: string; name: string };
const EMPTY = { code: "", kind: "percent", value: "10", minAmount: "", startsOn: "", endsOn: "", maxUses: "", categories: [] as string[], active: true };
const STATUS: Record<string, [string, string]> = {
  actif: ["Actif", "bg-emerald-50 text-success"],
  programme: ["Programmé", "bg-accent-soft text-accent-ink"],
  expire: ["Expiré", "bg-surface text-muted"],
  epuise: ["Épuisé", "bg-surface text-muted"],
  desactive: ["Désactivé", "bg-surface text-muted"],
};

export function PromoManager({ promos, categories }: { promos: PromoCode[]; categories: Cat[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState<{ original: string | null; f: typeof EMPTY } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const set = (patch: Partial<typeof EMPTY>) => setEdit((e) => (e ? { ...e, f: { ...e.f, ...patch } } : e));
  const open = (p?: PromoCode) =>
    (setError(null),
    setEdit(
      p
        ? { original: p.code, f: { code: p.code, kind: p.kind, value: String(p.value), minAmount: p.minAmount ? String(p.minAmount) : "", startsOn: p.startsOn ?? "", endsOn: p.endsOn ?? "", maxUses: p.maxUses ? String(p.maxUses) : "", categories: p.categories, active: p.active } }
        : { original: null, f: { ...EMPTY } },
    ));

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    setError(null);
    start(async () => {
      const r = await savePromo(edit.original, edit.f);
      if (r.ok) {
        setEdit(null);
        router.refresh();
      } else setError(r.error);
    });
  }

  const f = edit?.f;
  const preview = f
    ? `${f.code || "CODE"} : ${f.kind === "shipping" ? "livraison offerte" : f.kind === "percent" ? `−${f.value || 0} %` : `−${f.value || 0} DH`}${f.minAmount ? ` dès ${f.minAmount} DH d'achat` : ""}${f.categories.length ? ` sur ${f.categories.map((c) => categories.find((x) => x.slug === c)?.name ?? c).join(", ")}` : ""}${f.endsOn ? `, jusqu'au ${new Date(f.endsOn).toLocaleDateString("fr-FR")}` : ""}.`
    : "";

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button type="button" onClick={() => open()} className="inline-flex h-10 items-center gap-2 rounded-btn bg-ink px-4 text-[13.5px] font-semibold text-white transition hover:bg-accent">
          <Plus className="size-4" /> Créer un code
        </button>
      </div>

      {edit && f && (
        <form onSubmit={save} className="rounded-card bg-white p-5 ring-2 ring-accent md:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-extrabold">{edit.original ? `Modifier ${edit.original}` : "Nouveau code de réduction"}</h2>
            <button type="button" onClick={() => setEdit(null)} className="grid size-9 place-items-center rounded-btn text-muted hover:bg-surface" aria-label="Fermer">
              <X className="size-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label htmlFor="code">Code *</Label>
              <input id="code" value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, "") })} placeholder="EX. RENTREE10" className="field font-bold tracking-wider" required />
              <p className="mt-1 text-xs text-muted">Ce que le client tape au moment de commander.</p>
            </div>
            <div>
              <Label htmlFor="kind">Type de réduction</Label>
              <select id="kind" value={f.kind} onChange={(e) => set({ kind: e.target.value })} className="field">
                <option value="percent">Pourcentage</option>
                <option value="fixed">Montant fixe (DH)</option>
                <option value="shipping">Livraison offerte</option>
              </select>
            </div>
            {f.kind !== "shipping" && (
              <div>
                <Label htmlFor="value">Valeur *</Label>
                <div className="flex">
                  <input id="value" value={f.value} onChange={(e) => set({ value: e.target.value })} inputMode="decimal" className="field !rounded-e-none" />
                  <span className="grid place-items-center rounded-e-btn border border-s-0 border-line bg-surface px-3 text-xs font-bold text-muted">{f.kind === "percent" ? "%" : "DH"}</span>
                </div>
              </div>
            )}
            <div>
              <Label htmlFor="minAmount">Panier minimum</Label>
              <input id="minAmount" value={f.minAmount} onChange={(e) => set({ minAmount: e.target.value })} inputMode="decimal" placeholder="Sans minimum" className="field" />
            </div>
            <div>
              <Label htmlFor="startsOn">Début</Label>
              <input id="startsOn" type="date" value={f.startsOn} onChange={(e) => set({ startsOn: e.target.value })} className="field" />
              <p className="mt-1 text-xs text-muted">Vide = immédiatement.</p>
            </div>
            <div>
              <Label htmlFor="endsOn">Fin</Label>
              <input id="endsOn" type="date" value={f.endsOn} onChange={(e) => set({ endsOn: e.target.value })} className="field" />
              <p className="mt-1 text-xs text-muted">Vide = sans fin.</p>
            </div>
            <div>
              <Label htmlFor="maxUses">Nombre d&apos;utilisations maximum</Label>
              <input id="maxUses" value={f.maxUses} onChange={(e) => set({ maxUses: e.target.value })} inputMode="numeric" placeholder="Illimité" className="field" />
            </div>
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-[13px] font-semibold">Limiter à certains rayons</p>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const on = f.categories.includes(c.slug);
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => set({ categories: on ? f.categories.filter((x) => x !== c.slug) : [...f.categories, c.slug] })}
                      className={`h-9 rounded-full px-3.5 text-[13px] font-semibold transition ${on ? "bg-accent text-on-accent" : "bg-surface hover:bg-line"}`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-muted">{f.categories.length ? "Réduction calculée sur ces rayons seulement." : "Tout le catalogue."}</p>
            </div>
          </div>
          <p className="mt-5 rounded-btn bg-accent-soft px-4 py-3 text-[13.5px]">
            <span className="font-semibold">Aperçu pour le client :</span> {preview}
          </p>
          {error && <p className="mt-3 text-[13px] font-medium text-danger">{error}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setEdit(null)} className="h-10 rounded-btn px-4 text-[13.5px] font-semibold ring-1 ring-line">
              Annuler
            </button>
            <button disabled={pending} className="inline-flex h-10 items-center gap-2 rounded-btn bg-accent px-5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-60">
              {pending && <Loader2 className="size-4 animate-spin" />} Enregistrer le code
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-card bg-white ring-1 ring-line">
        {promos.length ? (
          <table className="w-full min-w-[680px] text-sm">
            <thead className="border-b border-line text-left text-[11.5px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3 font-bold">Code</th>
                <th className="px-3 py-3 font-bold">Réduction</th>
                <th className="px-3 py-3 font-bold">Conditions</th>
                <th className="px-3 py-3 text-center font-bold">Utilisations</th>
                <th className="px-3 py-3 font-bold">État</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {promos.map((p) => {
                const st = STATUS[promoStatus(p)];
                return (
                  <tr key={p.code}>
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        title="Copier le code"
                        onClick={() => (navigator.clipboard?.writeText(p.code), setCopied(p.code), setTimeout(() => setCopied(null), 1500))}
                        className="tabular inline-flex items-center gap-1.5 font-bold tracking-wider hover:text-accent"
                      >
                        {p.code} <Copy className="size-3.5 text-muted" />
                      </button>
                      {copied === p.code && <span className="ms-2 text-xs text-success">Copié</span>}
                    </td>
                    <td className="px-3 py-3 font-semibold">{promoLabel(p)}</td>
                    <td className="px-3 py-3 text-xs text-muted">
                      {p.minAmount ? `Dès ${p.minAmount} DH` : "Sans minimum"}
                      {p.categories.length ? ` · ${p.categories.map((c) => categories.find((x) => x.slug === c)?.name ?? c).join(", ")}` : ""}
                      {p.endsOn ? ` · jusqu'au ${new Date(p.endsOn).toLocaleDateString("fr-FR")}` : ""}
                    </td>
                    <td className="tabular px-3 py-3 text-center">
                      {p.used}
                      {p.maxUses ? ` / ${p.maxUses}` : ""}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${st[1]}`}>{st[0]}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="flex justify-end gap-1">
                        <button type="button" onClick={() => start(async () => (await togglePromo(p.code, !p.active), router.refresh()))} className="h-8 rounded-btn px-2.5 text-[12.5px] font-semibold ring-1 ring-line hover:ring-ink/40">
                          {p.active ? "Désactiver" : "Activer"}
                        </button>
                        <button type="button" onClick={() => open(p)} className="grid size-8 place-items-center rounded-btn text-muted hover:bg-surface hover:text-ink" aria-label="Modifier">
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => confirm(`Supprimer le code ${p.code} ? Les commandes passées ne sont pas modifiées.`) && start(async () => (await deletePromo(p.code), router.refresh()))}
                          className="grid size-8 place-items-center rounded-btn text-muted hover:bg-red-50 hover:text-danger"
                          aria-label="Supprimer"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="px-5 py-12 text-center text-sm text-muted">Aucun code. Créez un code pour vos clients ou vos réseaux sociaux (ex. RENTREE10).</p>
        )}
      </div>
    </div>
  );
}
