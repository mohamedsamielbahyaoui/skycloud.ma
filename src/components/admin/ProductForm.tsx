"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "@/components/PlainLink";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Copy, ImagePlus, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { deleteProduct, duplicateProduct, saveProduct } from "@/app/admin/actions";
import { CONDITIONS, WARRANTIES, missingInfo, type Category, type Product, type ProductExtra } from "@/lib/catalog-types";
import { compressImage } from "./image-utils";
import { GOOGLE_TITLE_MAX, productGoogleTitle } from "@/lib/seo-title";

type Attr = { k: string; v: string };
type Lang = "fr" | "ar" | "en";
const TABS = ["general", "prix", "descriptions", "caracteristiques", "photos", "google"] as const;
type Tab = (typeof TABS)[number];

export function Label({ children, htmlFor, hint }: { children: React.ReactNode; htmlFor?: string; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-semibold">
      {children} {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}
const Help = ({ children }: { children: React.ReactNode }) => <p className="mt-1 text-xs text-muted">{children}</p>;

/** Sélecteur de langue FR / AR / EN ; un point signale une traduction vide. */
function LangSwitch({ value, onChange, missing }: { value: Lang; onChange: (l: Lang) => void; missing: Partial<Record<Lang, boolean>> }) {
  return (
    <span className="inline-flex rounded-btn bg-surface p-0.5" role="tablist" aria-label="Langue">
      {(["fr", "ar", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          role="tab"
          aria-selected={value === l}
          onClick={() => onChange(l)}
          className={`relative h-7 rounded-[8px] px-2.5 text-[11.5px] font-bold uppercase transition ${value === l ? "bg-white text-ink shadow-soft" : "text-muted hover:text-ink"}`}
        >
          {l}
          {missing[l] && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-accent" aria-label="à traduire" />}
        </button>
      ))}
    </span>
  );
}

const SWITCH =
  "relative h-6 w-11 shrink-0 rounded-full bg-line transition peer-checked:bg-success peer-focus-visible:ring-2 peer-focus-visible:ring-accent after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5";

export function ProductForm({ product, categories, brands, siteName, domain }: { product: Product | null; categories: Category[]; brands: string[]; siteName: string; domain: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>("general");
  const [nameLang, setNameLang] = useState<Lang>("fr");
  const [descLang, setDescLang] = useState<Lang>("fr");
  const [f, setF] = useState({
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    sku: product?.sku ?? "",
    brand: product?.brandName ?? "",
    category: product?.category ?? categories[0]?.slug ?? "",
    price: product ? String(product.price) : "",
    promoPrice: product?.promoPrice != null ? String(product.promoPrice) : "",
    stock: product ? String(product.stock) : "10",
    shortDescription: product?.shortDescription ?? "",
    description: product?.description ?? "",
    variantGroup: product?.variantGroup ?? "",
    variantLabel: product?.variantLabel ?? "",
    featured: product?.featured ?? false,
    active: product?.active ?? true,
  });
  const ex0: ProductExtra = product?.extra ?? {};
  const [x, setX] = useState<Record<keyof ProductExtra, string>>({
    barcode: ex0.barcode ?? "",
    manufacturerRef: ex0.manufacturerRef ?? "",
    subcategory: ex0.subcategory ?? "",
    condition: ex0.condition ?? product?.attributes["État"] ?? "",
    warranty: ex0.warranty ?? "",
    promoStart: ex0.promoStart ?? "",
    promoEnd: ex0.promoEnd ?? "",
    lowStock: ex0.lowStock != null ? String(ex0.lowStock) : "",
    seoTitle: ex0.seoTitle ?? "",
    seoDescription: ex0.seoDescription ?? "",
    nameAr: ex0.nameAr ?? "",
    nameEn: ex0.nameEn ?? "",
    shortAr: ex0.shortAr ?? "",
    shortEn: ex0.shortEn ?? "",
    descriptionAr: ex0.descriptionAr ?? "",
    descriptionEn: ex0.descriptionEn ?? "",
    cutout: ex0.cutout ?? "",
  });
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [attrs, setAttrs] = useState<Attr[]>(Object.entries(product?.attributes ?? {}).map(([k, v]) => ({ k, v })));
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const setE = (k: keyof ProductExtra, v: string) => setX((s) => ({ ...s, [k]: v }));
  const specKeys = categories.find((c) => c.slug === f.category)?.specKeys ?? [];
  const missingSpecs = specKeys.filter((k) => !attrs.some((a) => a.k === k));

  // Bandeau « Fiche à compléter », calculé en direct
  const missing = useMemo(
    () =>
      missingInfo({
        images,
        shortDescription: f.shortDescription,
        description: f.description,
        price: Number(f.price) || 0,
        attributes: Object.fromEntries(attrs.filter((a) => a.k && a.v).map((a) => [a.k, a.v])),
        extra: { warranty: x.warranty, condition: x.condition },
      }),
    [images, f.shortDescription, f.description, f.price, attrs, x.warranty, x.condition],
  );
  const missingAr = !x.nameAr || !x.shortAr;
  const missingEn = !x.nameEn || !x.shortEn;

  const price = Number(String(f.price).replace(",", "."));
  const promo = Number(String(f.promoPrice).replace(",", "."));
  const discount = f.promoPrice && price > 0 && promo > 0 && promo < price ? Math.round((1 - promo / price) * 100) : 0;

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
  async function setCutout(file: File | undefined) {
    if (!file) return;
    try {
      setE("cutout", await compressImage(file, 1400, 0.9, false));
    } catch {
      setError("Impossible de lire cette image détourée (PNG ou WebP transparent).");
    }
  }
  const move = (i: number, dir: -1 | 1) =>
    setImages((cur) => {
      const next = [...cur];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  // Onglet qui contient le premier champ en erreur
  const TAB_OF: Record<string, Tab> = { name: "general", slug: "google", sku: "general", category: "general", brand: "general", price: "prix", promoPrice: "prix", stock: "prix", promoEnd: "prix", promoStart: "prix" };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFields({});
    start(async () => {
      const res = await saveProduct(product?.id ?? null, {
        ...f,
        images,
        attributes: Object.fromEntries(attrs.filter((a) => a.k.trim() && a.v.trim()).map((a) => [a.k.trim(), a.v.trim()])),
        extra: { ...x, lowStock: x.lowStock === "" ? "" : Number(x.lowStock) },
      });
      if (res.ok) router.push("/admin/produits?ok=enregistre");
      else {
        setError(res.error);
        window.scrollTo({ top: 0, behavior: "smooth" });
        const flds = res.fields ?? {};
        setFields(flds);
        const first = Object.keys(flds)[0]?.split(".").pop();
        if (first && TAB_OF[first]) setTab(TAB_OF[first]);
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
  const inpX = (name: keyof ProductExtra, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => ({
    id: name,
    value: x[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setE(name, e.target.value),
    className: "field",
    "aria-invalid": !!fields[`extra.${name}`],
    ...extra,
  });
  const err = (name: string) => (fields[name] || fields[`extra.${name}`]) && <p className="mt-1 text-xs font-medium text-danger">{fields[name] || fields[`extra.${name}`]}</p>;

  // Valeurs affichées selon la langue choisie
  const nameField = nameLang === "fr" ? "name" : nameLang === "ar" ? "nameAr" : "nameEn";
  const shortField = descLang === "fr" ? "shortDescription" : descLang === "ar" ? "shortAr" : "shortEn";
  const descField = descLang === "fr" ? "description" : descLang === "ar" ? "descriptionAr" : "descriptionEn";
  const val = (k: string) => (k in f ? String(f[k as keyof typeof f]) : x[k as keyof ProductExtra]);
  const put = (k: string, v: string) => (k in f ? set(k as keyof typeof f, v as never) : setE(k as keyof ProductExtra, v));

  // Aperçu Google
  const autoTitle = productGoogleTitle(f.name || "Nom du produit", siteName);
  const gTitle = productGoogleTitle(f.name || "Nom du produit", siteName, x.seoTitle);
  const gDesc = x.seoDescription || f.shortDescription || f.description.replace(/\s+/g, " ").slice(0, 160);
  const slugPreview =
    f.slug ||
    f.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const tabLabel: Record<Tab, React.ReactNode> = {
    general: "Général",
    prix: "Prix & stock",
    descriptions: (
      <>
        Descriptions{(missingAr || missingEn || !f.shortDescription) && <span className="ms-1.5 inline-block size-1.5 rounded-full bg-accent align-middle" />}
      </>
    ),
    caracteristiques: `Caractéristiques (${attrs.filter((a) => a.k && a.v).length})`,
    photos: `Photos (${images.length})`,
    google: "Google",
  };
  const box = "rounded-card bg-white p-5 ring-1 ring-line md:p-7";
  const unit = "grid place-items-center rounded-e-btn border border-s-0 border-line bg-surface px-3 text-xs font-bold text-muted";

  return (
    <form onSubmit={submit} noValidate>
      {missing.length > 0 && (
        <p className="mb-4 rounded-card bg-white p-4 text-[13.5px] text-muted ring-1 ring-line">
          <span className="font-semibold text-ink">Remarques</span> — Ajoutez : {missing.join(", ")}.
        </p>
      )}
      {error && (
        <p className="mb-4 flex items-start gap-2 rounded-btn bg-red-50 p-3.5 text-sm font-medium text-danger" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}

      <div className={box}>
        <div className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Sections de la fiche">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 pb-3 pt-1 text-[14px] font-semibold transition ${tab === t ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {tabLabel[t]}
            </button>
          ))}
        </div>

        {/* ───── Général ───── */}
        <div hidden={tab !== "general"} className="space-y-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor={nameField} className="text-[13px] font-semibold">
                Nom du produit {nameLang === "fr" && "*"}
              </label>
              <LangSwitch value={nameLang} onChange={setNameLang} missing={{ ar: !x.nameAr, en: !x.nameEn }} />
            </div>
            <input
              id={nameField}
              value={val(nameField)}
              onChange={(e) => put(nameField, e.target.value)}
              dir={nameLang === "ar" ? "rtl" : undefined}
              required={nameLang === "fr"}
              placeholder={nameLang === "fr" ? "Ex. JBL Tune 520BT · Casque Bluetooth" : nameLang === "ar" ? "الاسم بالعربية" : "English name"}
              className="field"
              aria-invalid={!!fields.name}
            />
            {nameLang !== "fr" && <Help>Vide = nom français affiché.</Help>}
            {err("name")}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="sku">Référence (SKU)</Label>
              <input {...inp("sku", { placeholder: "Ex. SPM-53" })} />
            </div>
            <div>
              <Label htmlFor="barcode">Code-barres (EAN)</Label>
              <input {...inpX("barcode", { inputMode: "numeric", placeholder: "13 chiffres" })} />
            </div>
            <div>
              <Label htmlFor="category">Catégorie *</Label>
              <select id="category" value={f.category} onChange={(e) => set("category", e.target.value)} className="field">
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              {err("category")}
            </div>
            <div>
              <Label htmlFor="subcategory">Sous-catégorie</Label>
              <input {...inpX("subcategory", { placeholder: "Facultatif. Ex. ultrabook" })} />
            </div>
            <div>
              <Label htmlFor="brand">Marque</Label>
              <input {...inp("brand", { list: "brands-list", placeholder: "Ex. HP" })} />
              <datalist id="brands-list">
                {brands.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="manufacturerRef">Référence fabricant</Label>
              <input {...inpX("manufacturerRef", { placeholder: "Ex. 3C6F2EA" })} />
              <Help>Affichée sur la fiche produit.</Help>
            </div>
            <div>
              <Label htmlFor="condition">État</Label>
              <input {...inpX("condition", { list: "conditions-list", placeholder: "Choisir ou saisir" })} />
              <datalist id="conditions-list">
                {CONDITIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="warranty">Garantie</Label>
              <input {...inpX("warranty", { list: "warranty-list", placeholder: "Ex. 6 mois" })} />
              <datalist id="warranty-list">
                {WARRANTIES.filter(Boolean).map((w) => (
                  <option key={w} value={w} />
                ))}
              </datalist>
              <Help>Affichée sur la fiche produit.</Help>
            </div>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-btn bg-surface px-4 py-3 text-sm font-medium">
            <span>
              Produit vedette <span className="block text-xs font-normal text-muted">Mis en avant dans « À la une » sur l&apos;accueil.</span>
            </span>
            <input type="checkbox" checked={f.featured} onChange={(e) => set("featured", e.target.checked)} className="peer sr-only" />
            <span className={SWITCH} />
          </label>
        </div>

        {/* ───── Prix & stock ───── */}
        <div hidden={tab !== "prix"} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="price">Prix de vente *</Label>
              <div className="flex">
                <input {...inp("price", { inputMode: "decimal", required: true, className: "field !rounded-e-none" })} />
                <span className={unit}>DH</span>
              </div>
              <Help>0 = « Prix sur demande » (pas d&apos;achat en ligne).</Help>
              {err("price")}
            </div>
            <div>
              <Label htmlFor="promoPrice">Prix promotionnel</Label>
              <div className="flex">
                <input {...inp("promoPrice", { inputMode: "decimal", className: "field !rounded-e-none" })} />
                <span className={unit}>DH</span>
              </div>
              {discount > 0 ? <Help>Remise affichée : −{discount} %</Help> : <Help>Vide = pas de promotion.</Help>}
              {err("promoPrice")}
            </div>
            <div>
              <Label htmlFor="promoStart">Début de la promotion</Label>
              <input {...inpX("promoStart", { type: "date" })} />
              <Help>Vide = immédiatement.</Help>
            </div>
            <div>
              <Label htmlFor="promoEnd">Fin de la promotion</Label>
              <input {...inpX("promoEnd", { type: "date" })} />
              <Help>Vide = sans fin. Le prix barré disparaît tout seul après cette date.</Help>
              {err("promoEnd")}
            </div>
            <div>
              <Label htmlFor="stock">Quantité en stock</Label>
              <div className="flex">
                <input {...inp("stock", { inputMode: "numeric", className: "field !rounded-e-none" })} />
                <span className={unit}>unités</span>
              </div>
              {err("stock")}
            </div>
            <div>
              <Label htmlFor="lowStock">Seuil d&apos;alerte</Label>
              <input {...inpX("lowStock", { inputMode: "numeric", placeholder: "3" })} />
              <Help>« Plus que N en stock » et alerte au tableau de bord à partir de ce seuil.</Help>
            </div>
          </div>
          <div className="rounded-btn bg-surface p-4">
            <p className="text-[13px] font-semibold">Versions (facultatif)</p>
            <Help>Donnez le même groupe à plusieurs produits (ex. 8 Go et 16 Go) : un sélecteur « Version » apparaît sur leurs fiches.</Help>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="variantGroup">Groupe</Label>
                <input {...inp("variantGroup", { placeholder: "Ex. Apple Watch Series 11" })} />
              </div>
              <div>
                <Label htmlFor="variantLabel">Libellé de cette version</Label>
                <input {...inp("variantLabel", { placeholder: "Ex. 16 Go / 512 Go" })} />
              </div>
            </div>
          </div>
        </div>

        {/* ───── Descriptions ───── */}
        <div hidden={tab !== "descriptions"} className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted">Textes affichés sur la fiche, dans chaque langue du site.</p>
            <LangSwitch value={descLang} onChange={setDescLang} missing={{ fr: !f.shortDescription, ar: missingAr, en: missingEn }} />
          </div>
          <div>
            <Label htmlFor={shortField} hint={`${val(shortField).length}/240`}>
              Description courte
            </Label>
            <input id={shortField} value={val(shortField)} onChange={(e) => put(shortField, e.target.value)} maxLength={240} dir={descLang === "ar" ? "rtl" : undefined} className="field" />
            <Help>Une phrase sous le nom du produit ; sert aussi de texte Google par défaut.</Help>
          </div>
          <div>
            <Label htmlFor={descField}>Description détaillée</Label>
            <textarea id={descField} value={val(descField)} onChange={(e) => put(descField, e.target.value)} rows={10} dir={descLang === "ar" ? "rtl" : undefined} className="field" />
            {descLang !== "fr" && <Help>Vide = texte français affiché.</Help>}
          </div>
        </div>

        {/* ───── Caractéristiques ───── */}
        <div hidden={tab !== "caracteristiques"}>
          <p className="mb-4 text-sm text-muted">Affichées dans la fiche technique ; celles du rayon servent aussi de filtres.</p>
          <div className="space-y-2">
            {attrs.map((a, i) => (
              <div key={i} className="flex gap-2">
                <input value={a.k} onChange={(e) => setAttrs((c) => c.map((y, n) => (n === i ? { ...y, k: e.target.value } : y)))} placeholder="Ex. Autonomie" className="field !h-10 flex-[2] text-sm" aria-label="Nom de la caractéristique" />
                <input value={a.v} onChange={(e) => setAttrs((c) => c.map((y, n) => (n === i ? { ...y, v: e.target.value } : y)))} placeholder="Ex. Intel Core i7" className="field !h-10 flex-[3] text-sm" aria-label="Valeur" />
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
        </div>

        {/* ───── Photos ───── */}
        <div hidden={tab !== "photos"} className="space-y-7">
          <div>
            <p className="text-[13px] font-semibold">Photos du produit</p>
            <Help>La première photo est la photo principale. Format carré conseillé, fond blanc. 10 photos maximum.</Help>
            <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {images.map((src, i) => (
                <li key={`${src.slice(-24)}-${i}`} className="group relative aspect-square overflow-hidden rounded-[12px] bg-surface ring-1 ring-line">
                  <img src={src} alt="" className="size-full object-contain p-1.5 mix-blend-multiply" />
                  {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-on-accent">Principale</span>}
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
          </div>
          <div>
            <p className="text-[13px] font-semibold">Image détourée (bannière d&apos;accueil)</p>
            <Help>PNG ou WebP sans fond, pour mettre ce produit en scène sur l&apos;accueil.</Help>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label
                className="relative grid size-[220px] cursor-pointer place-items-center overflow-hidden rounded-[14px] border-2 border-dashed border-line text-sm font-semibold text-muted transition hover:border-accent hover:text-accent"
                style={{ backgroundImage: "linear-gradient(45deg,#f1f3f7 25%,transparent 25%,transparent 75%,#f1f3f7 75%),linear-gradient(45deg,#f1f3f7 25%,transparent 25%,transparent 75%,#f1f3f7 75%)", backgroundSize: "18px 18px", backgroundPosition: "0 0,9px 9px" }}
              >
                {x.cutout ? (
                  <img src={x.cutout} alt="Image détourée" className="size-full object-contain p-3" />
                ) : (
                  <span className="flex items-center gap-2">
                    <Sparkles className="size-4" /> Choisir une image
                  </span>
                )}
                <input type="file" accept="image/png,image/webp" className="sr-only" onChange={(e) => (setCutout(e.target.files?.[0]), (e.target.value = ""))} />
              </label>
              {x.cutout && (
                <button type="button" onClick={() => setE("cutout", "")} className="inline-flex h-9 items-center gap-1.5 rounded-btn px-3 text-[13px] font-semibold text-danger ring-1 ring-red-200 hover:bg-red-50">
                  <X className="size-4" /> Retirer
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ───── Google ───── */}
        <div hidden={tab !== "google"} className="space-y-5">
          <div>
            <p className="mb-2 text-[13px] font-semibold">Aperçu dans Google</p>
            <div className="rounded-card p-5 ring-1 ring-line">
              <p className="text-[13px] text-ink">{siteName}</p>
              <p className="truncate text-[12px] text-muted">
                {domain} › produit › {slugPreview || "…"}
              </p>
              <p className="mt-1 line-clamp-1 text-[19px] leading-snug text-[#1a0dab]">{gTitle}</p>
              <p className="mt-0.5 line-clamp-2 text-[13.5px] text-ink/75">{gDesc || "Ajoutez une description courte pour donner envie de cliquer."}</p>
              <p className="mt-2 text-xs">
                <span className={gTitle.length > GOOGLE_TITLE_MAX ? "text-accent-ink" : "text-muted"}>Titre : {gTitle.length}/{GOOGLE_TITLE_MAX}</span>
                <span className={`ms-4 ${gDesc.length > 160 ? "text-accent-ink" : "text-muted"}`}>Description : {gDesc.length}/160</span>
              </p>
            </div>
          </div>
          <div>
            <Label htmlFor="seoTitle">Titre Google</Label>
            <input {...inpX("seoTitle", { placeholder: autoTitle })} />
            <Help>Vide = généré automatiquement (nom du produit et de la boutique).</Help>
          </div>
          <div>
            <Label htmlFor="seoDescription">Description Google</Label>
            <textarea id="seoDescription" value={x.seoDescription} onChange={(e) => setE("seoDescription", e.target.value)} rows={3} className="field" placeholder={f.shortDescription} />
            <Help>Vide = description courte. Idéalement 120 à 160 caractères.</Help>
          </div>
          <div>
            <Label htmlFor="slug" hint="vide = généré depuis le nom">
              Adresse de la page
            </Label>
            <input {...inp("slug", { placeholder: "nom-du-produit" })} />
            {err("slug")}
          </div>
        </div>
      </div>

      {/* Barre d'enregistrement */}
      <div className="sticky bottom-3 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-card bg-white/95 p-3 shadow-pop ring-1 ring-line backdrop-blur">
        {product && (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => confirm(`Supprimer définitivement « ${product.name} » ?`) && start(() => deleteProduct(product.id))}
              className="inline-flex h-11 items-center gap-1.5 rounded-btn px-3 text-[13.5px] font-semibold text-danger transition hover:bg-red-50"
            >
              <Trash2 className="size-4" /> Supprimer
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await duplicateProduct(product.id);
                  if (r.ok) router.push(`/admin/produits/${r.id}?ok=copie`);
                  else setError(r.error);
                })
              }
              className="inline-flex h-11 items-center gap-1.5 rounded-btn px-3 text-[13.5px] font-semibold text-ink/80 transition hover:bg-surface"
            >
              <Copy className="size-4" /> Dupliquer
            </button>
          </>
        )}
        <label className="ms-auto flex cursor-pointer items-center gap-2.5 px-2 text-[13.5px] font-semibold">
          <input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} className="peer sr-only" />
          <span className={SWITCH} />
          {f.active ? "Publié" : "Masqué"}
        </label>
        <Link href="/admin/produits" className="inline-flex h-11 items-center rounded-btn px-4 text-[13.5px] font-semibold ring-1 ring-line transition hover:ring-ink/40">
          Annuler
        </Link>
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center justify-center gap-2 rounded-btn bg-accent px-6 text-sm font-bold text-on-accent transition hover:bg-accent-hover disabled:opacity-70">
          {pending && <Loader2 className="size-4 animate-spin" />} {product ? "Enregistrer" : "Créer le produit"}
        </button>
      </div>
    </form>
  );
}
