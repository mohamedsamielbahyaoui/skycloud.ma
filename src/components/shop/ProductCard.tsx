"use client";
import { useT } from "@/lib/i18n-client";

import Image from "next/image";
import Link from "@/components/PlainLink";
import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { discountPercent, effectivePrice, type ProductCardData } from "@/lib/catalog-types";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { Price } from "../Price";
import { FavButton } from "./FavButton";

const SIZES = "(min-width:1280px) 250px, (min-width:768px) 30vw, 46vw";

export function ProductCard({ product: p, priority }: { product: ProductCardData; priority?: boolean }) {
  const t = useT();
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const price = effectivePrice(p);
  const discount = discountPercent(p);
  const out = p.stock <= 0;
  const low = !out && p.stock <= 3;

  function onAdd() {
    add({ slug: p.slug, name: p.name, price, image: p.image, stock: p.stock });
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  }

  return (
    <article className="group/card relative flex h-full flex-col overflow-hidden rounded-card bg-white shadow-soft transition-[box-shadow,transform] duration-200 ease-out hover:shadow-pop motion-safe:hover:-translate-y-0.5">
      <Link href={`/produit/${p.slug}`} className="relative block aspect-square bg-white" tabIndex={-1} aria-hidden>
        {p.image && <Image src={p.image} alt="" fill priority={priority} sizes={SIZES} className={`object-contain p-2 transition duration-300 ease-out md:p-3 ${p.hoverImage ? "" : "motion-safe:group-hover/card:scale-[1.04]"} ${p.hoverImage ? "lg:group-hover/card:opacity-0" : ""}`} />}
        {p.hoverImage && <Image src={p.hoverImage} alt="" fill loading="lazy" sizes={SIZES} className="object-contain p-2 opacity-0 transition-opacity duration-300 max-lg:hidden md:p-3 lg:group-hover/card:opacity-100" />}
        <span className="absolute start-2 top-2 flex flex-col items-start gap-1">
          {discount > 0 && <span className="rounded bg-danger px-1.5 py-0.5 text-[11.5px] font-bold text-white">-{discount} %</span>}
          {out && <span className="rounded bg-ink/80 px-1.5 py-0.5 text-[11.5px] font-semibold text-white">{t("Rupture")}</span>}
        </span>
      </Link>
      <FavButton slug={p.slug} name={p.name} className="absolute end-2 top-2 z-10" />

      <div className="flex flex-1 flex-col px-2.5 pb-3 pt-1 md:px-4 md:pb-4">
        {/* Logo de la marque (sinon son nom), sur une ligne de hauteur fixe pour aligner les cartes */}
        <p className="flex h-[26px] items-center text-[11.5px] font-medium uppercase tracking-wide text-muted">
          {p.brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.brandLogo} alt={p.brandName} title={p.brandName} loading="lazy" className="h-[18px] w-auto max-w-[96px] object-contain object-left md:h-[21px] md:max-w-[112px]" />
          ) : (
            p.brandName
          )}
        </p>
        <h3 className="mt-0.5 line-clamp-2 min-h-[2.6em] text-[13.5px] font-medium leading-[1.3] text-ink md:text-[14.5px]">
          <Link href={`/produit/${p.slug}`} className="after:absolute after:inset-0 group-hover/card:text-accent-ink">
            {p.name}
          </Link>
        </h3>
        <p className={`mt-1.5 flex items-center gap-1.5 text-[12px] font-medium ${out ? "text-muted" : low ? "text-accent-ink" : "text-success"}`}>
          <span className={`size-1.5 rounded-full ${out ? "bg-muted" : low ? "bg-accent" : "bg-success"}`} />
          {out ? t("Indisponible") : low ? t("Plus que {n} en stock", { n: p.stock }) : t("En stock")}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
          <div className="min-w-0">
            {discount > 0 && <p className="tabular mb-0.5 text-[12px] text-muted line-through">{formatPrice(p.price)}</p>}
            <Price value={price} className={discount > 0 ? "text-danger" : "text-ink"} />
          </div>
          {price > 0 && <button
            type="button"
            disabled={out}
            onClick={onAdd}
            aria-label={t("Ajouter {name} au panier", { name: p.name })}
            className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full transition active:scale-90 disabled:bg-line disabled:text-muted ${added ? "bg-success text-white" : "bg-accent text-on-accent hover:bg-accent-hover"}`}
          >
            {added ? <Check className="size-5 animate-pop" strokeWidth={2.5} /> : <ShoppingCart className="size-[19px]" strokeWidth={2} />}
          </button>}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, columns = 4 }: { products: ProductCardData[]; columns?: 4 | 5 }) {
  return (
    <ul className={`grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 ${columns === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
      {products.map((p, i) => (
        <li key={p.slug}>
          <ProductCard product={p} priority={i < 4} />
        </li>
      ))}
    </ul>
  );
}
