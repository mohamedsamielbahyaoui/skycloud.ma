"use client";
import { useT } from "@/lib/i18n-client";

import Link from "@/components/PlainLink";
import { Heart } from "lucide-react";
import { useFavorites } from "@/lib/favorites";

/** Cœur « ajouter aux favoris » : petit rebond à l'activation. */
export function FavButton({ slug, name, className = "" }: { slug: string; name: string; className?: string }) {
  const { has, toggle } = useFavorites();
  const on = has(slug);
  return (
    <button
      type="button"
      onClick={() => toggle(slug)}
      aria-pressed={on}
      aria-label={on ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`}
      className={`grid size-9 place-items-center rounded-full bg-white/90 shadow-soft transition-colors hover:text-danger ${on ? "text-danger" : "text-ink"} ${className}`}
    >
      <Heart key={String(on)} className={`size-[18px] ${on ? "animate-pop fill-current" : ""}`} strokeWidth={1.9} />
    </button>
  );
}

/** Lien « Favoris » de l'en-tête, avec compteur. */
export function FavLink({ className = "", label }: { className?: string; label?: boolean }) {
  const t = useT();
  const { ready, slugs } = useFavorites();
  const n = ready ? slugs.length : 0;
  return (
    <Link href="/favoris" className={className} aria-label={`Mes favoris, ${n} produit${n > 1 ? "s" : ""}`}>
      <span className="relative">
        <Heart className="size-[22px]" strokeWidth={1.7} />
        {n > 0 && <span className="tabular absolute -end-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10.5px] font-bold text-on-accent ring-2 ring-white">{n}</span>}
      </span>
      {label && <span>{t("Favoris")}</span>}
    </Link>
  );
}
