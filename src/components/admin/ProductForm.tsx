"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { deleteProduct, saveProduct } from "@/app/admin/actions";
import type { Category, Product } from "@/lib/catalog-types";
import { compressImage } from "./image-utils";

type Attr = { k: string; v: string };

export function Label({ children, htmlFor, hint }: { children: React.ReactNode; htmlFor?: string; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-semibold">
      {children} {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function ProductForm({ product, categories, brands }: { product: Product | null; categories: Category[]; brands: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [f, setF] = useState({
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    sku: product?.sku ?? "",
    brand: product?.brandName ?? "",
    category: product?.category ?? categories[0]?.slug ?? "",
    price: product ? String(product.price) : "",
    promoPrice: product?.promoPrice != null ? String(product.promoPrice) : "",
    stock: product ? String(product.stock) : "0",
    shortDescription: product?.shortDescription ?? "",
    description: product?.description ?? "",
    variantGroup: product?.variantGroup ?? "",
    variantLabel: product?.variantLabel ?? "",
    featured: product?.featured ?? false,
    active: product?.active ?? true,
  });
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [attrs, setAttrs] = useState<Attr[]>(Object.entries(product?.attributes ?? {}).map(([k, v]) => ({ k, v })));
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const specKeys = categories.find((c) => c.slug === f.category)?.specKeys ?? [];
  const missingSpecs = specKeys.filter((k) => !attrs.some((a) => a.k === k));

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    try {
      const next = await Promise.all([...files].slice(0, 10 - images.length).map((file) => compressImage(file)));
      setImages((cur) => [...cur, ...next]);
    } catch {
      setError("Impossible de lire cette image. Utilisez un fichier JPG, PNG ou WebP.");
    }
  }
  const move = (i: number, dir: -1 | 1) =>
    setImages((cur) => {
      const next = [...cur];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFields({});
    start(async () => {
      const res = await saveProduct(product?.id ?? null, {
        ...f,
        images,
        attributes: Object.fromEntries(attrs.filter((a) => a.k.trim() && a.v.trim()).map((a) => [a.k.trim(), a.v.trim()])),
      });
      if (res.ok) router.push("/admin/produits?ok=enregistre");
      else {
        setError(res.error);
        setFields(res.fields ?? {});
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  const inp = (name: keyof typeof f, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => ({
    id: name,
    value: String(f[name]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(name, e.target.value as never),
    className: "field",
    "aria-invalid": !!fields[name],
    ...extra,
  });
  const err = (name: string) => fields[name] && <p className="mt-1 text-xs font-medium text-danger">{fields[name]}</p>;
  const box = "rounded-card bg-white p-5 ring-1 ring-line md:p-6";

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
      <div className="space-y-5">
        {error && (
          <p className="flex items-start gap-2 rounded-btn bg-red-50 p-3.5 text-sm font-medium text-danger" role="alert">
            <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        )}
        <section className={box}>
          <h2 className="mb-4 font-extrabold">Informations</h2>
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Nom du produit</Label>
              <input {...inp("name", { required: true })} />
              {err("name")}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="brand">Marque</Label>
                <input {...inp("brand", { list: "brands-list" })} />
                <datalist id="brands-list">
                  {brands.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
              <div>
                <Label htmlFor="category">Catégorie</Label>
                <select id="category" value={f.category} onChange={(e) => set("category", e.target.value)} className="field">
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {err("category")}
              </div>
            </div>
            <div>
              <Label htmlFor="shortDescription" hint={`${f.shortDescription.length}/240`}>
                Accroche (une phrase)
              </Label>
              <input {...inp("shortDescription", { maxLength: 240 })} />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <textarea id="description" value={f.description} onChange={(e) => set("description", e.target.value)} rows={6} className="field" />
            </div>
          </div>
        </section>

        <section className={box}>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-extrabold">Photos</h2>
            <span className="text-xs text-muted">{images.length}/10 · la première est la photo principale</span>
          </div>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {images.map((src, i) => (
              <li key={`${src.slice(-24)}-${i}`} className="group relative aspect-square overflow-hidden rounded-[12px] bg-surface ring-1 ring-line">
                <img src={src} alt="" className="size-full object-contain p-1.5 mix-blend-multiply" />
                {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">Principale</span>}
                <span className="absolute inset-x-1 bottom-1 flex justify-between opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                  <span className="flex gap-1">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-7 place-items-center rounded-md bg-white shadow disabled:opacity-30" aria-label="Déplacer avant">
                      <ArrowLeft className="size-3.5" />
                    </button>
                    <button type="button" disabled={i === images.length - 1} onClick={() => move(i, 1)} className="grid size-7 place-items-center rounded-md bg-white shadow disabled:opacity-30" aria-label="Déplacer après">
                      <ArrowRight className="size-3.5" />
                    </button>
                  </span>
                  <button type="button" onClick={() => setImages((c) => c.filter((_, n) => n !== i))} className="grid size-7 place-items-center rounded-md bg-white text-danger shadow" aria-label="Supprimer la photo">
                    <X className="size-4" />
                  </button>
                </span>
              </li>
            ))}
            {images.length < 10 && (
              <li>
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border-2 border-dashed border-line text-xs font-semibold text-muted transition hover:border-accent hover:bg-accent-soft hover:text-accent">
                  <ImagePlus className="size-6" strokeWidth={1.6} /> Ajouter
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => (addFiles(e.target.files), (e.target.value = ""))} />
                </label>
              </li>
            )}
          </ul>
          <p className="mt-3 text-xs text-muted">Les photos sont réduites et converties automatiquement pour un affichage rapide. Préférez un fond blanc.</p>
        </section>

        <section className={box}>
          <h2 className="mb-1 font-extrabold">Caractéristiques techniques</h2>
          <p className="mb-4 text-xs text-muted">Affichées dans la fiche produit et utilisées comme filtres dans la catégorie.</p>
          <div className="space-y-2">
            {attrs.map((a, i) => (
              <div key={i} className="flex gap-2">
                <input value={a.k} onChange={(e) => setAttrs((c) => c.map((x, n) => (n === i ? { ...x, k: e.target.value } : x)))} placeholder="Ex. Autonomie" className="field !h-10 flex-[2] text-sm" aria-label="Nom de la caractéristique" />
                <input value={a.v} onChange={(e) => setAttrs((c) => c.map((x, n) => (n === i ? { ...x, v: e.target.value } : x)))} placeholder="Ex. 40 h" className="field !h-10 flex-[3] text-sm" aria-label="Valeur" />
                <button type="button" onClick={() => setAttrs((c) => c.filter((_, n) => n !== i))} className="grid size-10 shrink-0 place-items-center rounded-btn text-muted transition hover:bg-red-50 hover:text-danger" aria-label="Supprimer la caractéristique">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setAttrs((c) => [...c, { k: "", v: "" }])} className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
              <Plus className="size-4" /> Ajouter
            </button>
            {missingSpecs.map((k) => (
              <button key={k} type="button" onClick={() => setAttrs((c) => [...c, { k, v: "" }])} className="inline-flex h-9 items-center gap-1 rounded-btn border border-dashed border-line px-3 text-[13px] text-muted transition hover:border-accent hover:text-accent">
                <Plus className="size-3.5" /> {k}
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-5">
        <section className={box}>
          <h2 className="mb-4 font-extrabold">Prix et stock</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="price">Prix (DH)</Label>
              <input {...inp("price", { inputMode: "decimal", required: true })} />
              {err("price")}
            </div>
            <div>
              <Label htmlFor="promoPrice" hint="facultatif">
                Prix promo
              </Label>
              <input {...inp("promoPrice", { inputMode: "decimal" })} />
              {err("promoPrice")}
            </div>
            <div className="col-span-2">
              <Label htmlFor="stock">Quantité en stock</Label>
              <input {...inp("stock", { inputMode: "numeric" })} />
              {err("stock")}
            </div>
          </div>
        </section>

        <section className={box}>
          <h2 className="mb-3 font-extrabold">Visibilité</h2>
          {(
            [
              ["active", "Visible dans la boutique"],
              ["featured", "Mis en avant sur l'accueil"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex cursor-pointer items-center justify-between gap-3 py-2 text-sm font-medium">
              {label}
              <input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} className="peer sr-only" />
              <span className="relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-success peer-focus-visible:ring-2 peer-focus-visible:ring-accent after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
            </label>
          ))}
        </section>

        <section className={box}>
          <h2 className="mb-1 font-extrabold">Variantes</h2>
          <p className="mb-4 text-xs text-muted">Donnez le même groupe à plusieurs produits (ex. deux couleurs) : un sélecteur apparaît sur leurs fiches.</p>
          <div className="space-y-4">
            <div>
              <Label htmlFor="variantGroup">Groupe</Label>
              <input {...inp("variantGroup", { placeholder: "Ex. Soundcore R50i" })} />
            </div>
            <div>
              <Label htmlFor="variantLabel">Libellé de cette version</Label>
              <input {...inp("variantLabel", { placeholder: "Ex. Noir" })} />
            </div>
          </div>
        </section>

        <section className={box}>
          <h2 className="mb-4 font-extrabold">Référencement</h2>
          <div className="space-y-4">
            <div>
              <Label htmlFor="sku">Référence interne</Label>
              <input {...inp("sku")} />
            </div>
            <div>
              <Label htmlFor="slug" hint="laissez vide pour la générer">
                Adresse (URL)
              </Label>
              <input {...inp("slug", { placeholder: "nom-du-produit" })} />
              {err("slug")}
            </div>
          </div>
        </section>

        <div className="sticky bottom-4 flex gap-2 rounded-card bg-white p-3 shadow-pop ring-1 ring-line">
          {product && (
            <button
              type="button"
              disabled={pending}
              onClick={() => confirm(`Supprimer définitivement « ${product.name} » ?`) && start(() => deleteProduct(product.id))}
              className="grid size-12 shrink-0 place-items-center rounded-btn text-danger ring-1 ring-red-200 transition hover:bg-red-50"
              aria-label="Supprimer le produit"
            >
              <Trash2 className="size-[18px]" />
            </button>
          )}
          <button type="submit" disabled={pending} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-btn bg-accent text-sm font-bold text-on-accent transition hover:bg-accent-hover disabled:opacity-70">
            {pending && <Loader2 className="size-4 animate-spin" />} {product ? "Enregistrer" : "Créer le produit"}
          </button>
        </div>
      </div>
    </form>
  );
}
