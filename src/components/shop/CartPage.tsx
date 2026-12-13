"use client";
import { useT } from "@/lib/i18n-client";

import Image from "next/image";
import Link from "@/components/PlainLink";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, FileText, Info, ShoppingBag, Trash2 } from "lucide-react";
import { refreshCart } from "@/app/actions/cart";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useStore } from "../StoreProvider";
import { Price } from "../Price";
import { QtyStepper } from "./CartDrawer";
import { MAX_QTY_PER_LINE } from "@/lib/order-limits";

/** Met le panier à jour avec les prix et stocks actuels du serveur. */
export function useCartSync() {
  const { ready, lines, sync } = useCart();
  const [removed, setRemoved] = useState<string[]>([]);
  const [synced, setSynced] = useState(false);
  const key = lines.map((l) => l.slug).join(",");
  useEffect(() => {
    if (!ready) return;
    if (!key) {
      setSynced(true);
      return;
    }
    let alive = true;
    refreshCart(key.split(","))
      .then((fresh) => {
        if (!alive) return;
        const gone = sync(fresh);
        if (gone.length) setRemoved(gone);
      })
      .catch(() => {})
      .finally(() => alive && setSynced(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);
  return { removed, synced };
}

export function RemovedNotice({ names }: { names: string[] }) {
  const t = useT();
  if (!names.length) return null;
  return (
    <p className="mb-4 flex items-start gap-2.5 rounded-card bg-accent-soft p-4 text-sm text-accent-ink" role="status">
      <Info className="mt-0.5 size-4 shrink-0" />
      <span>
        {names.length > 1 ? t("Ces produits ne sont plus disponibles et ont été retirés") : t("Ce produit n'est plus disponible et a été retiré")} de votre panier : <strong>{names.join(", ")}</strong>.
      </span>
    </p>
  );
}

export function CartPage() {
  const t = useT();
  const { ready, lines, subtotal, count, setQty, remove } = useCart();
  const { shippingZones, cashOnDelivery } = useStore();
  const { removed } = useCartSync();
  const fees = shippingZones.map((z) => z.fee);

  if (!ready) return <div className="skeleton mt-6 h-72 rounded-card" />;

  if (!lines.length)
    return (
      <div className="mt-6">
        <RemovedNotice names={removed} />
        <div className="flex flex-col items-center rounded-card bg-white shadow-soft px-6 py-16 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-surface text-muted">
            <ShoppingBag className="size-9" strokeWidth={1.4} />
          </span>
          <h2 className="mt-6 text-2xl font-bold">{t("Votre panier est vide")}</h2>
          <p className="mt-2 max-w-sm text-sm text-muted">{t("Parcourez les catégories et ajoutez les produits qui vous intéressent.")}</p>
          <Link href="/boutique" className="btn btn-primary mt-6">
            Découvrir le catalogue <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    );

  return (
    <div className="mt-6 grid gap-7 lg:grid-cols-[1fr_380px] lg:gap-10">
      <div>
        <RemovedNotice names={removed} />
        <ul className="divide-y divide-line rounded-card bg-white shadow-soft">
          {lines.map((l) => (
            <li key={l.slug} className="flex gap-3.5 p-3.5 md:gap-4 md:p-5">
              <Link href={`/produit/${l.slug}`} className="relative size-[88px] shrink-0 overflow-hidden rounded-btn bg-surface md:size-[112px]">
                {l.image && <Image src={l.image} alt="" fill sizes="112px" className="object-contain p-1.5" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/produit/${l.slug}`} className="line-clamp-2 text-[14.5px] font-semibold leading-snug hover:text-accent md:text-base">
                      {l.name}
                    </Link>
                    <p className="tabular mt-1 text-[13px] text-muted">{t("{price} l'unité", { price: formatPrice(l.price) })}</p>
                    {l.stock !== undefined && l.stock <= 3 && <p className="mt-0.5 text-xs font-medium text-accent-ink">{t("Plus que {n} en stock", { n: l.stock })}</p>}
                  </div>
                  <button onClick={() => remove(l.slug)} className="-me-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-red-50 hover:text-danger" aria-label={`Retirer ${l.name} du panier`}>
                    <Trash2 className="size-[18px]" />
                  </button>
                </div>
                <div className="mt-auto flex items-center justify-between pt-3">
                  <QtyStepper small value={l.qty} max={l.stock && l.stock > 0 ? Math.min(MAX_QTY_PER_LINE, l.stock) : MAX_QTY_PER_LINE} onChange={(n) => setQty(l.slug, n)} />
                  <Price value={l.price * l.qty} />
                </div>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/boutique" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
          <ArrowLeft className="size-4" /> {t("Continuer mes achats")}
        </Link>
      </div>

      <aside className="lg:sticky lg:top-[150px] lg:self-start">
        <div className="rounded-card bg-white shadow-soft p-5 md:p-6">
          <h2 className="text-[17px] font-bold">{t("Récapitulatif")}</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink/70">
                {t("Sous-total ({n} article(s))", { n: count })}
              </dt>
              <dd className="tabular font-semibold">{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink/70">{t("Livraison")}</dt>
              <dd className="tabular text-end font-semibold">
                {fees.length ? (Math.min(...fees) === Math.max(...fees) ? formatPrice(fees[0]) : t("{a} à {b}", { a: formatPrice(Math.min(...fees)), b: formatPrice(Math.max(...fees)) })) : "—"}
              </dd>
            </div>
          </dl>
          <p className="mt-1.5 text-xs text-muted">{t("Le montant exact dépend de votre ville, choisie à l'étape suivante.")}</p>
          <div className="mt-4 flex items-center justify-between rounded-btn bg-accent-soft px-4 py-3.5">
            <span className="text-[14.5px] font-bold">{t("Total hors livraison")}</span>
            <Price value={subtotal} size="lg" className="text-accent-ink" />
          </div>
          <Link href="/commande" className="btn btn-primary mt-4 h-[54px] w-full text-base font-bold">
            Passer la commande <ArrowRight className="size-[18px]" />
          </Link>
          <Link href="/devis" className="btn btn-outline mt-2.5 h-12 w-full text-[14.5px] font-semibold">
            <FileText className="size-[18px]" /> {t("Obtenir un devis (PDF)")}
          </Link>
          {cashOnDelivery && <p className="mt-3 text-center text-xs text-muted">{t("Paiement en espèces à la livraison · Sans création de compte")}</p>}
        </div>
      </aside>
    </div>
  );
}
