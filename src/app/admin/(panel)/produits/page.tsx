import { requireManager } from "@/lib/auth";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { fetchCategories, fetchProducts, missingInfo, promoActive } from "@/lib/catalog";
import { normalize } from "@/lib/catalog-filter";
import { getDb } from "@/lib/db";
import { ButtonLink, Card, Flash, PageHeader } from "@/components/admin/ui";
import { QuickNumber, QuickToggles } from "@/components/admin/ProductRowControls";
import { BulkBar, DuplicateButton } from "@/components/admin/ProductBulk";

export const metadata: Metadata = { title: "Produits" };

const FLASH: Record<string, string> = { supprime: "Produit supprimé.", enregistre: "Produit enregistré." };
const VIEWS = [
  ["", "Tous"],
  ["publies", "Publiés"],
  ["masques", "Masqués"],
  ["a-completer", "À compléter"],
  ["promo", "En promotion"],
  ["stock-bas", "Stock bas"],
] as const;
const SORTS = [
  ["", "Plus récents"],
  ["modifies", "Modifiés récemment"],
  ["prix", "Prix croissant"],
  ["stock", "Stock croissant"],
  ["nom", "Nom (A → Z)"],
] as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; rayon?: string; marque?: string; vue?: string; tri?: string; ok?: string }> }) {
  await requireManager();
  const { q = "", rayon = "", marque = "", vue = "", tri = "", ok } = await searchParams;
  const db = await getDb();
  const [all, categories] = await Promise.all([fetchProducts(db.query), fetchCategories(db.query)]);
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  const low = (p: (typeof all)[number]) => p.stock <= (p.extra.lowStock ?? 3);
  const inView = (p: (typeof all)[number], v: string) =>
    v === "publies" ? p.active : v === "masques" ? !p.active : v === "a-completer" ? missingInfo(p).length > 0 : v === "promo" ? p.promoPrice != null : v === "stock-bas" ? low(p) : true;
  const counts = Object.fromEntries(VIEWS.map(([v]) => [v, all.filter((p) => inView(p, v)).length]));
  const products = all
    .filter(
      (p) =>
        inView(p, vue) &&
        (!rayon || p.category === rayon) &&
        (!marque || p.brand === marque) &&
        terms.every((t) => normalize(`${p.name} ${p.brandName} ${p.sku} ${p.extra.barcode ?? ""} ${p.extra.manufacturerRef ?? ""}`).includes(t)),
    )
    .sort((a, b) =>
      tri === "prix" ? a.price - b.price : tri === "stock" ? a.stock - b.stock : tri === "nom" ? a.name.localeCompare(b.name, "fr") : tri === "modifies" ? b.id - a.id : b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
    );
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const brandList = [...new Map(all.filter((p) => p.brand).map((p) => [p.brand, p.brandName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const qs = (v: string) => {
    const u = new URLSearchParams({ ...(q && { q }), ...(rayon && { rayon }), ...(marque && { marque }), ...(tri && { tri }), ...(v && { vue: v }) });
    return `/admin/produits${u.size ? `?${u}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Produits"
        subtitle={`${counts.publies} publiés · ${counts.masques} masqués · ${counts["a-completer"]} fiche(s) à compléter · prix et stock modifiables directement dans la liste.`}
      >
        <ButtonLink href="/admin/produits/nouveau">
          <Plus className="size-4" /> Nouveau produit
        </ButtonLink>
      </PageHeader>
      <Flash message={ok ? FLASH[ok] : undefined} />
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-line" aria-label="Vues">
        {VIEWS.map(([v, label]) => (
          <Link
            key={v}
            href={qs(v)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-[13.5px] font-semibold transition ${vue === v ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label} <span className={`tabular rounded-full px-1.5 text-[11px] ${vue === v ? "bg-accent text-on-accent" : "bg-surface text-muted"}`}>{counts[v]}</span>
          </Link>
        ))}
      </nav>
      <form className="mb-4 flex flex-wrap gap-2">
        {vue && <input type="hidden" name="vue" value={vue} />}
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} placeholder="Nom, marque, référence…" className="field !h-10 !pl-10 text-sm" aria-label="Rechercher un produit" />
        </div>
        <select name="rayon" defaultValue={rayon} className="field !h-10 !w-auto text-sm" aria-label="Filtrer par catégorie">
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="marque" defaultValue={marque} className="field !h-10 !w-auto text-sm" aria-label="Filtrer par marque">
          <option value="">Toutes les marques</option>
          {brandList.map(([slug, name]) => (
            <option key={slug} value={slug}>
              {name}
            </option>
          ))}
        </select>
        <select name="tri" defaultValue={tri} className="field !h-10 !w-auto text-sm" aria-label="Trier">
          {SORTS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        <button className="h-10 rounded-btn bg-ink px-4 text-[13.5px] font-semibold text-white transition hover:bg-accent">Filtrer</button>
      </form>

      {products.length > 0 && <BulkBar total={products.length} />}
      <Card className="overflow-x-auto">
        {products.length > 0 && (
          <ul className="divide-y divide-line md:hidden">
            {products.map((p) => (
              <li key={p.id} className={`px-4 py-3 ${p.active ? "" : "opacity-60"}`}>
                <Link href={`/admin/produits/${p.id}`} className="flex items-center gap-3">
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-[10px] border border-line bg-white">{p.images[0] && <Image src={p.images[0]} alt="" fill sizes="48px" className="object-contain p-1" />}</span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-[14px] font-semibold leading-snug">{p.name}</span>
                    <span className="text-xs text-muted">
                      {p.brandName} · {catName.get(p.category) ?? p.category}
                    </span>
                  </span>
                </Link>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    Prix <QuickNumber id={p.id} field="price" value={p.price} suffix="DH" />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    Stock <QuickNumber id={p.id} field="stock" value={p.stock} />
                  </label>
                  <QuickToggles id={p.id} active={p.active} featured={p.featured} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {products.length ? (
          <table className="w-full min-w-[760px] text-sm max-md:hidden">
            <thead className="border-b border-line text-left text-[11.5px] uppercase tracking-wider text-muted">
              <tr>
                <th className="w-10 py-3 pl-5" />
                <th className="px-3 py-3 font-bold">Produit</th>
                <th className="px-3 py-3 font-bold">Catégorie</th>
                <th className="px-3 py-3 text-right font-bold">Prix</th>
                <th className="px-3 py-3 text-right font-bold">Stock</th>
                <th className="px-5 py-3 text-right font-bold">Vedette / Visible</th>
                <th className="w-12 py-3 pr-4" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((p) => (
                <tr key={p.id} className={`transition hover:bg-surface/70 ${p.active ? "" : "opacity-60"}`}>
                  <td className="py-2.5 pl-5">
                    <input type="checkbox" name="ids" value={p.id} form="bulk" className="size-4 accent-[var(--accent)]" aria-label={`Sélectionner ${p.name}`} />
                  </td>
                  <td className="px-3 py-2.5">
                    <Link href={`/admin/produits/${p.id}`} className="flex items-center gap-3">
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-[10px] bg-surface">{p.images[0] && <Image src={p.images[0]} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}</span>
                      <span className="min-w-0">
                        <span className="line-clamp-1 font-semibold hover:underline">{p.name}</span>
                        <span className="text-xs text-muted">
                          {p.sku && `${p.sku} · `}
                          {p.brandName}
                          {p.promoPrice != null && (promoActive(p.extra) ? " · en promotion" : " · promo programmée")}
                          {missingInfo(p).length > 0 && <span className="ms-1.5 rounded bg-amber-50 px-1.5 py-px font-semibold text-amber-800">à compléter</span>}
                          {low(p) && <span className="ms-1.5 rounded bg-red-50 px-1.5 py-px font-semibold text-danger">stock bas</span>}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-muted">{catName.get(p.category) ?? p.category}</td>
                  <td className="px-3 py-2.5 text-right">
                    <QuickNumber id={p.id} field="price" value={p.price} suffix="DH" />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <QuickNumber id={p.id} field="stock" value={p.stock} />
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <QuickToggles id={p.id} active={p.active} featured={p.featured} />
                  </td>
                  <td className="py-2.5 pr-4">
                    <DuplicateButton id={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-5 py-14 text-center text-sm text-muted">Aucun produit ne correspond.</p>
        )}
      </Card>
    </>
  );
}
