"use client";
import { useT } from "@/lib/i18n-client";

import Link from "@/components/PlainLink";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { productCards } from "@/app/actions/cart";
import type { ProductCardData } from "@/lib/catalog-types";
import { useFavorites } from "@/lib/favorites";
import { ProductGrid } from "./ProductCard";

export function FavoritesList() {
  const t = useT();
  const { ready, slugs } = useFavorites();
  const [cards, setCards] = useState<ProductCardData[] | null>(null);
  const key = slugs.join(",");
  useEffect(() => {
    if (!ready) return;
    if (!key) return setCards([]);
    let alive = true;
    productCards(key.split(","))
      .then((c) => alive && setCards(c))
      .catch(() => alive && setCards([]));
    return () => {
      alive = false;
    };
  }, [ready, key]);

  if (cards === null) return <div className="skeleton mt-6 h-72 rounded-card" />;
  const shown = cards.filter((c) => slugs.includes(c.slug));
  if (!shown.length)
    return (
      <div className="mt-6 flex flex-col items-center rounded-card bg-white shadow-soft px-6 py-16 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-surface text-muted">
          <Heart className="size-8" strokeWidth={1.4} />
        </span>
        <h2 className="mt-5 text-xl font-bold">{t("Aucun favori pour le moment")}</h2>
        <p className="mt-1.5 max-w-sm text-sm text-muted">{t("Touchez le cœur d'un produit pour le retrouver ici. Vos favoris restent enregistrés sur cet appareil.")}</p>
        <Link href="/boutique" className="btn btn-primary mt-6">
          {t("Voir le catalogue")}
        </Link>
      </div>
    );
  return (
    <div className="mt-5">
      <p className="mb-4 text-sm text-muted">
        {t("{n} produit(s) enregistré(s) sur cet appareil.", { n: shown.length })}
      </p>
      <ProductGrid products={shown} columns={5} />
    </div>
  );
}
