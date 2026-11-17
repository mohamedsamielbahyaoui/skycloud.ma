"use client";
import { useT } from "@/lib/i18n-client";

import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";

export function CartButton() {
  const t = useT();
  const { count, subtotal, setOpen, bump, ready } = useCart();
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="group flex h-12 items-center gap-2.5 rounded-btn px-2.5 text-ink transition hover:bg-surface md:bg-surface md:px-3.5 md:hover:bg-accent-soft"
      aria-label={t("Ouvrir le panier, {n} article(s)", { n: count })}
    >
      <span className="relative">
        <ShoppingBag className="size-[23px]" strokeWidth={1.7} />
        {ready && count > 0 && (
          <span key={bump} className="tabular absolute -end-2 -top-1.5 grid h-[19px] min-w-[19px] animate-pop place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent ring-2 ring-white">
            {count}
          </span>
        )}
      </span>
      <span className="hidden text-start leading-tight lg:block">
        <span className="block text-[11px] text-muted">{t("Mon panier")}</span>
        <span className="tabular block text-[13.5px] font-bold">{formatPrice(ready ? subtotal : 0)}</span>
      </span>
    </button>
  );
}
