"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import { createBrand } from "@/app/admin/actions";
import { readAsDataUrl } from "./image-utils";

/** Bouton « Ajouter une marque » : nom obligatoire, logo facultatif (SVG ou PNG à fond transparent). */
export function AddBrandButton() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const d = dialog.current;
    const reset = () => {
      setName("");
      setLogo(null);
      setError(null);
    };
    d?.addEventListener("close", reset);
    return () => d?.removeEventListener("close", reset);
  }, []);

  async function pick(file?: File) {
    if (!file) return;
    if (file.size > 380 * 1024) return setError("Fichier trop lourd (380 Ko maximum). Préférez un SVG ou un PNG à fond transparent.");
    setError(null);
    setLogo(await readAsDataUrl(file));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await createBrand(name, logo);
      if (!r.ok) return setError(r.error);
      dialog.current?.close();
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="btn-primary inline-flex h-10 items-center gap-1.5 px-4 text-sm">
        <Plus className="size-4" strokeWidth={2.4} /> Ajouter une marque
      </button>
      <dialog ref={dialog} className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-card bg-white p-0 shadow-pop backdrop:bg-ink/40">
        <form onSubmit={submit} className="p-5 md:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Nouvelle marque</h2>
              <p className="mt-0.5 text-sm text-muted">Elle sera proposée dans les fiches produit.</p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} className="grid size-9 place-items-center rounded-btn text-muted transition hover:bg-surface" aria-label="Fermer">
              <X className="size-5" />
            </button>
          </div>

          <label htmlFor="brand-name" className="mb-1.5 block text-sm font-semibold">
            Nom de la marque
          </label>
          <input id="brand-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Lenovo" maxLength={60} required autoFocus />

          <p className="mb-1.5 mt-4 text-sm font-semibold">
            Logo <span className="font-normal text-muted">(facultatif)</span>
          </p>
          <div className="flex items-center gap-3">
            <span className="grid h-14 w-28 shrink-0 place-items-center rounded-[12px] bg-surface px-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo ? <img src={logo} alt="" className="max-h-8 max-w-full object-contain" /> : <span className="text-[11px] font-bold uppercase text-muted">{name || "Logo"}</span>}
            </span>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
              <ImagePlus className="size-4" /> {logo ? "Changer" : "Choisir un fichier"}
              <input type="file" accept="image/svg+xml,image/png,image/webp,image/jpeg" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            </label>
            {logo && (
              <button type="button" onClick={() => setLogo(null)} className="text-[13px] font-semibold text-muted hover:text-danger">
                Retirer
              </button>
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted">SVG ou PNG à fond transparent, 380 Ko maximum. Sans logo, le nom est affiché.</p>

          {error && <p className="mt-3 rounded-btn bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className="h-10 rounded-btn px-4 text-sm font-semibold text-muted transition hover:bg-surface">
              Annuler
            </button>
            <button type="submit" disabled={pending} className="btn-primary inline-flex h-10 items-center gap-1.5 px-4 text-sm">
              {pending && <Loader2 className="size-4 animate-spin" />} Enregistrer
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
