import { t } from "@/lib/i18n";
import { storeConfig } from "@config/store.config";
import Link from "@/components/PlainLink";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { getCatalog, toCard } from "@/lib/catalog";
import { listProducts, parseFilters, type Facet } from "@/lib/catalog-filter";
import { formatPrice } from "@/lib/format";
import { ProductGrid } from "./ProductCard";
import { ActiveChips, FiltersMobile, FiltersSidebar, ListingShell, PendingArea, SortSelect, type FilterData } from "./ListingControls";

export type SearchParams = Record<string, string | string[] | undefined>;

/** compact : sur mobile et tablette, une seule ligne (le dernier élément est raccourci avec « … »). */
export function Breadcrumb({ items, compact }: { items: { label: string; href?: string }[]; compact?: boolean }) {
  const base = `https://${process.env.STORE_DOMAIN || storeConfig.domain}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ label: "Accueil", href: "/" }, ...items].map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.label, ...(it.href ? { item: base + it.href } : {}) })),
  };
  return (
    <nav aria-label={t("Fil d'Ariane")} className={`mb-3 text-[12.5px] text-muted ${compact ? "max-lg:mb-2" : ""}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ol className={`flex flex-wrap items-center gap-1.5 ${compact ? "max-lg:flex-nowrap max-lg:overflow-hidden" : ""}`}>
        <li className="shrink-0">
          <Link href="/" className="hover:text-ink">
            {t("Accueil")}
          </Link>
        </li>
        {items.map((it, i) => (
          <li key={it.label} className={`flex items-center gap-1.5 ${compact ? (i === items.length - 1 ? "max-lg:min-w-0 max-lg:[&>span]:truncate" : "max-lg:shrink-0") : ""}`}>
            <ChevronRight className="size-3.5 shrink-0" />
            {it.href ? (
              <Link href={it.href} className="hover:text-ink">
                {t(it.label)}
              </Link>
            ) : (
              <span className="font-medium text-ink" aria-current="page">
                {t(it.label)}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

type Props = {
  title: string;
  intro?: string;
  lead?: string; // paragraphe d'introduction (rayon)
  breadcrumb: { label: string; href?: string }[];
  basePath: string;
  searchParams: SearchParams;
  category?: string; // rayon imposé (page /categorie/…)
  emptyHint?: string;
};

export async function Listing({ title, intro, lead, breadcrumb, basePath, searchParams, category, emptyHint }: Props) {
  const { products, categories } = await getCatalog();
  const one = (k: string) => (Array.isArray(searchParams[k]) ? searchParams[k]![0] : searchParams[k]) as string | undefined;
  const rayon = category ?? one("rayon");
  const cat = categories.find((c) => c.slug === rayon);
  const filters = parseFilters(searchParams, { category: cat?.slug });
  const result = listProducts(products, filters, cat?.specKeys ?? []);

  // Compteurs par rayon (pages sans rayon imposé)
  let categoryFacets: Facet[] | undefined;
  if (!category) {
    const scope = listProducts(products, { q: filters.q, perPage: 10000 }).items;
    categoryFacets = categories.map((c) => ({ value: c.slug, label: c.name, count: scope.filter((p) => p.category === c.slug).length })).filter((c) => c.count > 0);
  }

  const data: FilterData = {
    categories: categoryFacets,
    brands: result.brands,
    specs: result.specs,
    priceRange: result.priceRange,
    hasPromo: products.some((p) => p.promoPrice != null && p.promoPrice < p.price),
  };

  const chips: { label: string; param: string; value?: string; sep?: string }[] = [];
  if (!category && cat) chips.push({ label: cat.name, param: "rayon" });
  for (const b of filters.brands ?? []) chips.push({ label: result.brands.find((x) => x.value === b)?.label ?? b, param: "marque", value: b, sep: "," });
  if (filters.min != null) chips.push({ label: t("Dès {price}", { price: formatPrice(filters.min) }), param: "min" });
  if (filters.max != null) chips.push({ label: t("Jusqu'à {price}", { price: formatPrice(filters.max) }), param: "max" });
  if (filters.inStock) chips.push({ label: t("En stock"), param: "stock" });
  if (filters.promo) chips.push({ label: "En promotion", param: "promo" });
  for (const [k, vals] of Object.entries(filters.specs ?? {})) for (const v of vals) chips.push({ label: `${k} : ${v}`, param: `c.${k}`, value: v, sep: "|" });

  const pageHref = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (v && k !== "page") sp.set(k, Array.isArray(v) ? v[0] : v);
    if (p > 1) sp.set("page", String(p));
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };

  return (
    <ListingShell keep={category ? [] : []}>
      <div className="container-x pb-4 pt-5 md:pt-7">
        <Breadcrumb items={breadcrumb} />
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-[28px] font-bold leading-tight tracking-[-0.01em] md:text-[40px]">{t(title)}</h1>
            <p className="mt-1 text-sm text-muted">
              <span className="tabular font-semibold text-ink">{result.total}</span> {result.total > 1 ? t("produits") : t("produit")}
              {intro ? ` · ${intro}` : ""}
            </p>
            {lead && <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink/75">{lead}</p>}
          </div>
          <div className="flex items-center gap-2">
            <FiltersMobile data={data} activeCount={chips.length} total={result.total} />
            <SortSelect />
          </div>
        </div>

        <div className="mt-6 grid gap-7 lg:grid-cols-[264px_1fr]">
          <FiltersSidebar data={data} />
          <PendingArea>
            <ActiveChips chips={chips} />
            {result.items.length ? (
              <>
                <ProductGrid products={result.items.map(toCard)} />
                {result.pages > 1 && (
                  <nav aria-label={t("Pagination")} className="mt-10 flex items-center justify-center gap-1.5">
                    <PageLink href={pageHref(result.page - 1)} disabled={result.page <= 1} label={t("Page précédente")}>
                      <ChevronLeft className="size-4" />
                    </PageLink>
                    {Array.from({ length: result.pages }, (_, i) => i + 1).map((p) => (
                      <PageLink key={p} href={pageHref(p)} active={p === result.page} label={`Page ${p}`}>
                        {p}
                      </PageLink>
                    ))}
                    <PageLink href={pageHref(result.page + 1)} disabled={result.page >= result.pages} label={t("Page suivante")}>
                      <ChevronRight className="size-4" />
                    </PageLink>
                  </nav>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center rounded-card bg-surface px-6 py-16 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-white text-muted shadow-soft">
                  <SearchX className="size-7" strokeWidth={1.5} />
                </span>
                <p className="mt-5 font-display text-xl font-bold">{t("Aucun produit trouvé")}</p>
                <p className="mt-1 max-w-sm text-sm text-muted">{emptyHint ?? t("Essayez de retirer un filtre ou d'élargir la fourchette de prix.")}</p>
                <Link href="/boutique" className="mt-6 inline-flex h-11 items-center rounded-btn bg-ink px-6 text-sm font-semibold text-white transition hover:bg-accent">
                  {t("Voir tout le catalogue")}
                </Link>
              </div>
            )}
          </PendingArea>
        </div>
      </div>
    </ListingShell>
  );
}

function PageLink({ href, children, active, disabled, label }: { href: string; children: React.ReactNode; active?: boolean; disabled?: boolean; label: string }) {
  const cls = `tabular grid size-10 place-items-center rounded-btn text-sm font-semibold transition ${active ? "bg-ink text-white" : "hover:bg-surface"}`;
  if (disabled) return <span className={`${cls} opacity-30`}>{children}</span>;
  return (
    <Link href={href} className={cls} aria-label={label} aria-current={active ? "page" : undefined}>
      {children}
    </Link>
  );
}
