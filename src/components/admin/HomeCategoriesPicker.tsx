"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, Monitor, Smartphone } from "lucide-react";
import { saveHomeCategories } from "@/app/admin/actions";
import { HOME_CATEGORIES_MAX } from "@/lib/home-categories";

type Row = { slug: string; name: string; count: number };

/** Choix des rayons affichés sur l'accueil : 6 sur téléphone, 8 sur ordinateur (dans l'ordre du menu). */
export function HomeCategoriesPicker({ rows, initial }: { rows: Row[]; initial: { mobile: string[]; desktop: string[] } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mobile, setMobile] = useState(new Set(initial.mobile));
  const [desktop, setDesktop] = useState(new Set(initial.desktop));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const order = (set: Set<string>) => rows.map((r) => r.slug).filter((s) => set.has(s));
  const dirty = order(mobile).join() !== initial.mobile.join() || order(desktop).join() !== initial.desktop.join();

  const toggle = (set: Set<string>, update: (s: Set<string>) => void, slug: string, max: number) => {
    const next = new Set(set);
    if (next.has(slug)) next.delete(slug);
    else if (next.size < max) next.add(slug);
    update(next);
    setMsg(null);
  };

  const save = () =>
    start(async () => {
      const r = await saveHomeCategories(order(mobile), order(desktop));
      setMsg(r.ok ? { ok: true, text: "Enregistré : l'accueil est à jour." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });

  const box = (on: boolean, disabled: boolean, onClick: () => void, label: string) => (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-7 place-items-center rounded-[8px] border-2 transition ${on ? "border-accent bg-accent text-on-accent" : "border-line bg-white hover:border-accent/60"} disabled:cursor-not-allowed disabled:opacity-35`}
    >
      {on && <Check className="size-4" strokeWidth={3} />}
    </button>
  );

  const counter = (n: number, max: number) => (
    <span className={`tabular rounded-full px-2 py-0.5 text-[11.5px] font-bold ${n === max ? "bg-accent text-on-accent" : "bg-surface text-muted"}`}>
      {n}/{max}
    </span>
  );

  return (
    <section className="mb-6 rounded-card bg-white p-5 shadow-soft md:p-6">
      <h2 className="text-lg font-bold">Rayons affichés sur l&apos;accueil</h2>
      <p className="mt-1 text-sm text-muted">
        Cochez {HOME_CATEGORIES_MAX.mobile} rayons pour le téléphone et {HOME_CATEGORIES_MAX.desktop} pour l&apos;ordinateur : ils tiennent tous dans un seul écran. Ils
        s&apos;affichent dans l&apos;ordre de la liste ci-dessous. Tous les rayons restent visibles sur la page « Toutes les catégories ».
      </p>

      <div className="mt-4 overflow-hidden rounded-[14px] border border-line">
        <div className="grid grid-cols-[1fr_96px_96px] items-center gap-2 bg-surface px-4 py-2.5 text-[12.5px] font-semibold text-muted">
          <span>Rayon</span>
          <span className="flex flex-col items-center gap-1">
            <span className="flex items-center gap-1">
              <Smartphone className="size-4" /> Téléphone
            </span>
            {counter(mobile.size, HOME_CATEGORIES_MAX.mobile)}
          </span>
          <span className="flex flex-col items-center gap-1">
            <span className="flex items-center gap-1">
              <Monitor className="size-4" /> Ordinateur
            </span>
            {counter(desktop.size, HOME_CATEGORIES_MAX.desktop)}
          </span>
        </div>
        <ul className="divide-y divide-line">
          {rows.map((r) => {
            const empty = r.count === 0;
            return (
              <li key={r.slug} className="grid grid-cols-[1fr_96px_96px] items-center gap-2 px-4 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-[14.5px] font-semibold">{r.name}</span>
                  <span className="text-xs text-muted">{empty ? "Rayon vide : non affiché" : `${r.count} produit${r.count > 1 ? "s" : ""}`}</span>
                </span>
                <span className="grid place-items-center">
                  {box(mobile.has(r.slug), empty || (!mobile.has(r.slug) && mobile.size >= HOME_CATEGORIES_MAX.mobile), () => toggle(mobile, setMobile, r.slug, HOME_CATEGORIES_MAX.mobile), `${r.name} sur téléphone`)}
                </span>
                <span className="grid place-items-center">
                  {box(desktop.has(r.slug), empty || (!desktop.has(r.slug) && desktop.size >= HOME_CATEGORIES_MAX.desktop), () => toggle(desktop, setDesktop, r.slug, HOME_CATEGORIES_MAX.desktop), `${r.name} sur ordinateur`)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending || !dirty || !mobile.size || !desktop.size} className="btn-primary inline-flex h-10 items-center gap-1.5 px-5 text-sm">
          {pending && <Loader2 className="size-4 animate-spin" />} Enregistrer
        </button>
        {(!mobile.size || !desktop.size) && <span className="text-sm text-danger">Cochez au moins un rayon pour chaque écran.</span>}
        {msg && <span className={`text-sm font-medium ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</span>}
      </div>
    </section>
  );
}
