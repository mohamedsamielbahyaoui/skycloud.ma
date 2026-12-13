"use client";
import { useT } from "@/lib/i18n-client";

import Image from "next/image";
import Link from "@/components/PlainLink";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useStore } from "../StoreProvider";
import { Price } from "../Price";
import { MAX_QTY_PER_LINE } from "@/lib/order-limits";

export function QtyStepper({ value, max = MAX_QTY_PER_LINE, onChange, small }: { value: number; max?: number; onChange: (n: number) => void; small?: boolean }) {
  const t = useT();
  const s = small ? "size-8" : "size-11";
  return (
    <div className="inline-flex items-center rounded-btn border border-line bg-white">
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} className={`${s} grid place-items-center rounded-s-[12px] transition hover:bg-surface disabled:opacity-30`} aria-label={t("Diminuer la quantité")}>
        <Minus className="size-4" />
      </button>
      <span className={`tabular ${small ? "w-7 text-[13px]" : "w-9 text-[15px]"} text-center font-semibold`} aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} className={`${s} grid place-items-center rounded-e-[12px] transition hover:bg-surface disabled:opacity-30`} aria-label={t("Augmenter la quantité")}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}

/** Panier coulissant, ouvert à chaque ajout. */
export function CartDrawer() {
  const t = useT();
  const { open, setOpen, lines, subtotal, count, setQty, remove } = useCart();
  const { shippingZones } = useStore();
  const pathname = usePathname();
  const minFee = shippingZones.length ? Math.min(...shippingZones.map((z) => z.fee)) : null;

  useEffect(() => setOpen(false), [pathname, setOpen]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div className={`fixed inset-0 z-[60] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
      <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-ink/45 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("Panier")}
        className={`absolute inset-y-0 end-0 flex w-full max-w-[430px] flex-col bg-white shadow-2xl transition-transform duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? "translate-x-0" : "translate-x-full rtl:-translate-x-full"}`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <h2 className="text-lg font-bold">
            {t("Mon panier")} <span className="tabular ms-1 text-sm font-semibold text-muted">({count})</span>
          </h2>
          <button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full transition hover:bg-surface" aria-label={t("Fermer le panier")} tabIndex={open ? 0 : -1}>
            <X className="size-5" />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="grid size-20 place-items-center rounded-full bg-surface text-muted">
              <ShoppingBag className="size-9" strokeWidth={1.4} />
            </span>
            <p className="mt-5 font-display text-lg font-bold">{t("Votre panier est vide")}</p>
            <p className="mt-1 text-sm text-muted">{t("Ajoutez des produits pour les retrouver ici.")}</p>
            <Link href="/boutique" onClick={() => setOpen(false)} className="mt-6 inline-flex h-11 items-center rounded-btn bg-ink px-6 text-sm font-semibold text-white transition hover:bg-accent">
              {t("Découvrir le catalogue")}
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {lines.map((l) => (
                <li key={l.slug} className="flex gap-3.5 py-4">
                  <Link href={`/produit/${l.slug}`} className="relative size-[76px] shrink-0 overflow-hidden rounded-btn bg-surface" tabIndex={open ? 0 : -1}>
                    {l.image && <Image src={l.image} alt="" fill sizes="76px" className="object-contain p-1.5 mix-blend-multiply" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/produit/${l.slug}`} className="line-clamp-2 text-[13.5px] font-medium leading-snug hover:text-accent" tabIndex={open ? 0 : -1}>
                        {l.name}
                      </Link>
                      <button onClick={() => remove(l.slug)} className="-me-1.5 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-red-50 hover:text-danger" aria-label={`Retirer ${l.name}`} tabIndex={open ? 0 : -1}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <QtyStepper small value={l.qty} max={l.stock && l.stock > 0 ? Math.min(MAX_QTY_PER_LINE, l.stock) : MAX_QTY_PER_LINE} onChange={(n) => setQty(l.slug, n)} />
                      <span className="tabular text-[15px] font-bold">{formatPrice(l.price * l.qty)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="shrink-0 border-t border-line bg-surface/60 p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium">{t("Sous-total")}</span>
                <Price value={subtotal} size="lg" />
              </div>
              <p className="mt-1 text-xs text-muted">
                {minFee !== null ? `Livraison à partir de ${formatPrice(minFee)}, calculée à l'étape suivante.` : t("Livraison calculée à l'étape suivante.")}
              </p>
              <Link href="/commande" onClick={() => setOpen(false)} className="mt-4 flex h-[52px] items-center justify-center rounded-btn bg-accent text-[15px] font-bold text-on-accent transition hover:bg-accent-hover active:scale-[0.99]" tabIndex={open ? 0 : -1}>
                {t("Commander")}
              </Link>
              <Link href="/panier" onClick={() => setOpen(false)} className="mt-2 flex h-11 items-center justify-center rounded-btn text-sm font-semibold transition hover:bg-white" tabIndex={open ? 0 : -1}>
                {t("Voir le panier")}
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
