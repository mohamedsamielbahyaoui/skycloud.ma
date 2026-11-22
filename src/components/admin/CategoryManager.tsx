"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { deleteCategory, saveCategory } from "@/app/admin/actions";
import type { Category } from "@/lib/catalog-types";
import { compressImage } from "./image-utils";

type Row = Category & { count: number };

function CategoryRow({ cat, onError }: { cat: Row | null; onError: (m: string | null) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(cat?.name ?? "");
  const [position, setPosition] = useState(String(cat?.position ?? 0));
  const [specs, setSpecs] = useState((cat?.specKeys ?? []).join(", "));
  const [active, setActive] = useState(cat?.active ?? true);
  const [image, setImage] = useState<string | null | undefined>(undefined); // undefined = inchangé
  const [seo, setSeo] = useState({ title: cat?.seo?.title ?? "", description: cat?.seo?.description ?? "", intro: cat?.seo?.intro ?? "" });
  const [seoOpen, setSeoOpen] = useState(false);
  const seoDirty = seo.title !== (cat?.seo?.title ?? "") || seo.description !== (cat?.seo?.description ?? "") || seo.intro !== (cat?.seo?.intro ?? "");
  const shown = image === undefined ? cat?.image : image;
  const dirty = !cat || name !== cat.name || position !== String(cat.position) || specs !== cat.specKeys.join(", ") || active !== cat.active || image !== undefined || seoDirty;

  function save() {
    onError(null);
    start(async () => {
      const res = await saveCategory(cat?.slug ?? null, {
        name,
        position,
        active,
        specKeys: specs.split(",").map((s) => s.trim()).filter(Boolean),
        seo,
        ...(image !== undefined ? { image } : {}),
      });
      if (!res.ok) return onError(res.error);
      if (!cat) {
        setName("");
        setSpecs("");
        setImage(undefined);
      } else setImage(undefined);
      router.refresh();
    });
  }
  function del() {
    if (!cat || !confirm(`Supprimer la catégorie « ${cat.name} » ?`)) return;
    onError(null);
    start(async () => {
      const res = await deleteCategory(cat.slug);
      if (!res.ok) onError(res.error);
      router.refresh();
    });
  }

  return (
    <li className={`grid items-center gap-3 p-4 md:grid-cols-[64px_1.3fr_80px_2fr_auto] ${cat ? "" : "bg-accent-soft/50"}`}>
      <label className="relative grid size-16 cursor-pointer place-items-center overflow-hidden rounded-[12px] bg-surface text-muted ring-1 ring-line transition hover:ring-accent" title="Changer l'image">
        {shown ? <img src={shown} alt="" className="size-full object-contain p-1 mix-blend-multiply" /> : <ImagePlus className="size-5" />}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async (e) => e.target.files?.[0] && setImage(await compressImage(e.target.files[0], 600))} />
      </label>
      <div>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={cat ? "" : "Nom de la nouvelle catégorie"} className="field !h-10 text-sm font-semibold" aria-label="Nom du rayon" />
        {cat && (
          <p className="mt-1 text-xs text-muted">
            {cat.count} produit{cat.count > 1 ? "s" : ""} · /categorie/{cat.slug} ·{" "}
            <button type="button" onClick={() => setSeoOpen((o) => !o)} className="font-semibold text-accent-ink hover:underline">
              {seoOpen ? "Masquer Google" : seo.title || seo.description || seo.intro ? "Google ✓" : "Google & introduction"}
            </button>
          </p>
        )}
      </div>
      <input value={position} onChange={(e) => setPosition(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className="field !h-10 text-center text-sm" aria-label="Ordre d'affichage" title="Ordre d'affichage" />
      <input value={specs} onChange={(e) => setSpecs(e.target.value)} placeholder="Filtres : Écran, Batterie, Connectivité" className="field !h-10 text-sm" aria-label="Caractéristiques utilisées comme filtres, séparées par des virgules" />
      <div className="flex items-center justify-end gap-2">
        {cat && (
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted" title="Visible dans la boutique">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="peer sr-only" />
            <span className="relative h-5 w-9 rounded-full bg-line transition peer-checked:bg-success after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4" />
          </label>
        )}
        <button onClick={save} disabled={pending || !dirty || name.trim().length < 2} className="inline-flex h-10 items-center gap-1.5 rounded-btn bg-ink px-3.5 text-[13px] font-semibold text-white transition hover:bg-accent disabled:opacity-30">
          {pending ? <Loader2 className="size-4 animate-spin" /> : !cat && <Plus className="size-4" />} {cat ? "Enregistrer" : "Créer"}
        </button>
        {cat && (
          <button onClick={del} disabled={pending} className="grid size-10 place-items-center rounded-btn text-muted transition hover:bg-red-50 hover:text-danger" aria-label={`Supprimer ${cat.name}`}>
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {cat && seoOpen && (
        <div className="grid gap-3 rounded-btn bg-surface p-4 md:col-span-5 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[12.5px] font-semibold" htmlFor={`seo-t-${cat.slug}`}>
              Titre Google <span className="font-normal text-muted">({(seo.title || cat.name).length}/60)</span>
            </label>
            <input id={`seo-t-${cat.slug}`} value={seo.title} onChange={(e) => setSeo((x) => ({ ...x, title: e.target.value }))} placeholder={`${cat.name} au meilleur prix au Maroc`} className="field !h-10 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-[12.5px] font-semibold" htmlFor={`seo-d-${cat.slug}`}>
              Description Google <span className="font-normal text-muted">({seo.description.length}/160)</span>
            </label>
            <input id={`seo-d-${cat.slug}`} value={seo.description} onChange={(e) => setSeo((x) => ({ ...x, description: e.target.value }))} placeholder="Vide = générée automatiquement" className="field !h-10 text-sm" />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[12.5px] font-semibold" htmlFor={`seo-i-${cat.slug}`}>
              Texte d&apos;introduction <span className="font-normal text-muted">(affiché sous le titre du rayon)</span>
            </label>
            <textarea id={`seo-i-${cat.slug}`} value={seo.intro} onChange={(e) => setSeo((x) => ({ ...x, intro: e.target.value }))} rows={2} placeholder="Ex. Des accessoires d'origine, testés par notre équipe et garantis." className="field text-sm" />
          </div>
        </div>
      )}
    </li>
  );
}

export function CategoryManager({ categories }: { categories: Row[] }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error && (
        <p className="mb-4 rounded-btn bg-red-50 px-4 py-3 text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      )}
      <ul className="divide-y divide-line overflow-hidden rounded-card bg-white ring-1 ring-line">
        <li className="hidden gap-3 bg-surface/60 px-4 py-2.5 text-[11.5px] font-bold uppercase tracking-wider text-muted md:grid md:grid-cols-[64px_1.3fr_80px_2fr_auto]">
          <span>Image</span>
          <span>Catégorie</span>
          <span className="text-center">Ordre</span>
          <span>Filtres de la catégorie</span>
          <span />
        </li>
        {categories.map((c) => (
          <CategoryRow key={c.slug} cat={c} onError={setError} />
        ))}
        <CategoryRow cat={null} onError={setError} />
      </ul>
    </>
  );
}
