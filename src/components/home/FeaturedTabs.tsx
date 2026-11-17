"use client";
import { useT } from "@/lib/i18n-client";

import { useState } from "react";
import type { ProductCardData } from "@/lib/catalog-types";
import { ProductCard } from "../shop/ProductCard";

type Tab = { key: string; label: string; products: ProductCardData[] };

/** Sélection de produits avec onglets par catégorie. */
export function FeaturedTabs({ tabs }: { tabs: Tab[] }) {
  const t = useT();
  const [active, setActive] = useState(tabs[0]?.key);
  const current = tabs.find((t) => t.key === active) ?? tabs[0];
  if (!current) return null;
  return (
    <div>
      <div
        role="tablist"
        aria-label={t("Catégories")}
        className="rail -mx-4 mb-4 flex gap-5 overflow-x-auto border-b border-line px-4 md:mx-0 md:mb-5 md:gap-7 md:px-0"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={t.key === current.key}
            onClick={() => setActive(t.key)}
            className={`-mb-px shrink-0 border-b-2 pb-2.5 pt-1 text-[14px] font-semibold transition-colors md:text-[15px] ${
              t.key === current.key
                ? "border-accent text-ink"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-5">
          {current.products.map((p) => (
            <li key={p.slug}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
