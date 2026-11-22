"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { listMediaForPicker } from "@/app/admin/media-actions";

/** Fenêtre de choix d'une photo déjà présente sur le site (médiathèque). */
export function MediaPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (url: string) => void }) {
  const [items, setItems] = useState<{ url: string; label: string }[] | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open) return;
    let alive = true;
    listMediaForPicker().then((r) => alive && setItems(r));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const needle = q.trim().toLowerCase();
  const shown = (items ?? []).filter((m) => !needle || m.label.toLowerCase().includes(needle));
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Choisir une photo" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-3xl animate-fade-up flex-col overflow-hidden rounded-card bg-white shadow-pop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-line p-4">
          <h2 className="font-extrabold">Choisir dans la médiathèque</h2>
          <label className="relative ms-auto w-full max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Produit, rayon, logo…" className="field !h-10 !ps-9 text-sm" aria-label="Rechercher une photo" />
          </label>
          <button type="button" onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-btn text-muted transition hover:bg-surface hover:text-ink" aria-label="Fermer">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">
          {!items ? (
            <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" /> Chargement des photos…
            </p>
          ) : shown.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted">Aucune photo ne correspond.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {shown.map((m) => (
                <li key={m.url}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(m.url);
                      onClose();
                    }}
                    className="group block w-full text-start"
                  >
                    <span className="relative block aspect-square overflow-hidden rounded-[12px] bg-surface ring-1 ring-line transition group-hover:ring-2 group-hover:ring-accent">
                      <Image src={m.url} alt="" fill sizes="140px" className="object-contain p-1.5" />
                    </span>
                    <span className="mt-1 line-clamp-2 text-[11.5px] leading-tight text-muted group-hover:text-ink">{m.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
