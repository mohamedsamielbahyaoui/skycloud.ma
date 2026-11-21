import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { fetchCategories, fetchProducts } from "@/lib/catalog";
import { normalize } from "@/lib/catalog-filter";
import { getDb } from "@/lib/db";
import { ButtonLink, Card, Flash, PageHeader } from "@/components/admin/ui";
import { QuickNumber, QuickToggles } from "@/components/admin/ProductRowControls";

export const metadata: Metadata = { title: "Produits" };

const FLASH: Record<string, string> = { supprime: "Produit supprimé.", enregistre: "Produit enregistré." };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; rayon?: string; ok?: string }> }) {
  const { q = "", rayon = "", ok } = await searchParams;
  const db = await getDb();
  const [all, categories] = await Promise.all([fetchProducts(db.query), fetchCategories(db.query)]);
  const terms = normalize(q).split(/\s+/).filter(Boolean);
  const products = all.filter((p) => (!rayon || p.category === rayon) && terms.every((t) => normalize(`${p.name} ${p.brandName} ${p.sku}`).includes(t)));
  const catName = new Map(categories.map((c) => [c.slug, c.name]));

  return (
    <>
      <PageHeader title="Produits" subtitle={`${all.length} produits · prix et stock modifiables directement dans la liste.`}>
        <ButtonLink href="/admin/produits/nouveau">
          <Plus className="size-4" /> Nouveau produit
        </ButtonLink>
      </PageHeader>
      <Flash message={ok ? FLASH[ok] : undefined} />
      <form className="mb-4 flex flex-wrap gap-2">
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
        <button className="h-10 rounded-btn bg-ink px-4 text-[13.5px] font-semibold text-white transition hover:bg-accent">Filtrer</button>
      </form>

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
                <th className="px-5 py-3 font-bold">Produit</th>
                <th className="px-3 py-3 font-bold">Catégorie</th>
                <th className="px-3 py-3 text-right font-bold">Prix</th>
                <th className="px-3 py-3 text-right font-bold">Stock</th>
                <th className="px-5 py-3 text-right font-bold">À la une / Visible</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((p) => (
                <tr key={p.id} className={`transition hover:bg-surface/70 ${p.active ? "" : "opacity-60"}`}>
                  <td className="px-5 py-2.5">
                    <Link href={`/admin/produits/${p.id}`} className="flex items-center gap-3">
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-[10px] bg-surface">{p.images[0] && <Image src={p.images[0]} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}</span>
                      <span className="min-w-0">
                        <span className="line-clamp-1 font-semibold hover:underline">{p.name}</span>
                        <span className="text-xs text-muted">
                          {p.brandName}
                          {p.promoPrice != null && " · en promotion"}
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
