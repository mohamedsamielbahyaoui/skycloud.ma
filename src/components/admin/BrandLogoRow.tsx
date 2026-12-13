"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { saveBrandLogo } from "@/app/admin/actions";
import { readAsDataUrl } from "./image-utils";

export function BrandLogoRow({ slug, name, logo, uploaded, products }: { slug: string; name: string; logo: string | null; uploaded: boolean; products: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (data: string | null) =>
    start(async () => {
      const r = await saveBrandLogo(slug, data);
      setError(r.ok ? null : r.error);
      if (r.ok) router.refresh();
    });
  async function pick(file?: File) {
    if (!file) return;
    if (file.size > 380 * 1024) return setError("Fichier trop lourd (380 Ko maximum). Préférez un SVG ou un PNG à fond transparent.");
    run(await readAsDataUrl(file));
  }
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-5">
      <span className="grid h-12 w-20 shrink-0 place-items-center rounded-[12px] bg-surface px-2.5 md:h-14 md:w-28 md:px-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo ? <img src={logo} alt="" className="max-h-8 max-w-full object-contain" /> : <span className="text-[11px] font-bold uppercase text-muted">{name}</span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold">{name}</span>
        <span className="text-xs text-muted">
          {products} produit{products > 1 ? "s" : ""} · {logo ? (uploaded ? "Logo envoyé" : "Logo officiel") : "Sans logo : le nom est affiché"}
        </span>
        {error && <span className="block text-xs text-danger">{error}</span>}
      </span>
      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} {logo ? "Remplacer" : "Ajouter"}
        <input type="file" accept="image/svg+xml,image/png,image/webp,image/jpeg" className="sr-only" disabled={pending} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {uploaded && (
        <button type="button" disabled={pending} onClick={() => run(null)} className="grid size-9 place-items-center rounded-btn text-muted transition hover:bg-red-50 hover:text-danger" aria-label={`Retirer le logo de ${name}`}>
          <Trash2 className="size-4" />
        </button>
      )}
    </li>
  );
}
