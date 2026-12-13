"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "@/components/PlainLink";
import { ChevronRight, Package, ShieldCheck, UserPlus } from "lucide-react";
import { sessionOrderSummaries, type SessionOrder } from "@/app/actions/session-orders";
import { formatDate, formatPrice } from "@/lib/format";
import { useT } from "@/lib/i18n-client";
import { STATUS_LABELS, type OrderStatus } from "@/lib/order-status";
import { sessionOrderTokens } from "@/lib/session-orders";

const tone: Record<OrderStatus, string> = {
  nouvelle: "bg-accent-soft text-accent-ink",
  confirmee: "bg-emerald-50 text-success",
  expediee: "bg-emerald-50 text-success",
  livree: "bg-surface text-ink",
  annulee: "bg-red-50 text-danger",
};

/** Invitation à créer un compte pour garder le suivi (commande passée sans compte). */
export function KeepOrdersCta({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <div className={`rounded-card bg-accent-soft p-5 md:p-6 ${className}`}>
      <p className="flex items-center gap-2 text-[16px] font-bold text-accent-ink">
        <ShieldCheck className="size-5 shrink-0" /> {t("Gardez le suivi de vos commandes")}
      </p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-ink/80">
        {t("Sans compte, vos commandes ne restent visibles que pendant cette visite. Créez votre compte en quelques secondes : elles y seront rattachées, et vos coordonnées seront pré-remplies à votre prochaine commande.")}
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Link href="/compte?inscription=1" className="btn btn-primary">
          <UserPlus className="size-[18px]" /> {t("Créer mon compte")}
        </Link>
        <Link href="/compte" className="btn btn-outline bg-white">
          {t("J'ai déjà un compte")}
        </Link>
      </div>
    </div>
  );
}

/** Commandes passées pendant la visite en cours, sans compte. */
export function SessionOrders({ loggedIn, variant = "page" }: { loggedIn: boolean; variant?: "page" | "compact" }) {
  const t = useT();
  const [orders, setOrders] = useState<SessionOrder[] | null>(null);

  useEffect(() => {
    const tokens = sessionOrderTokens();
    if (!tokens.length) return setOrders([]);
    sessionOrderSummaries(tokens).then(setOrders, () => setOrders([]));
  }, []);

  if (orders === null) return variant === "page" ? <div className="mt-6 h-40 animate-pulse rounded-card bg-white shadow-soft" /> : null;
  if (!orders.length) {
    if (variant === "compact") return null;
    return (
      <div className="mt-6 rounded-card bg-white px-5 py-10 text-center shadow-soft">
        <p className="text-[16px] font-semibold">{t("Aucune commande pendant cette visite")}</p>
        <p className="mx-auto mt-1 max-w-md text-[14px] text-muted">
          {loggedIn ? t("Retrouvez toutes vos commandes dans votre compte.") : t("Le lien « Voir ma commande » de l'e-mail de confirmation reste valable à tout moment.")}
        </p>
        <Link href={loggedIn ? "/compte" : "/boutique"} className="btn btn-primary mt-5">
          {loggedIn ? t("Mon compte") : t("Voir le catalogue")}
        </Link>
      </div>
    );
  }

  return (
    <div className={variant === "page" ? "mt-6 grid gap-4" : "mx-auto mt-6 grid max-w-md gap-4"}>
      <section className="rounded-card bg-white p-5 shadow-soft md:p-6">
        <h2 className="text-[17px] font-bold">{variant === "page" ? t("Commandes de cette visite") : t("Vos commandes de cette visite")}</h2>
        <ul className="mt-2 divide-y divide-line">
          {orders.map((o) => (
            <li key={o.token}>
              <Link href={`/commande/confirmation/${o.token}`} className="group flex items-center gap-3 py-3.5">
                <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-btn bg-surface text-accent">
                  {o.image ? <Image src={o.image} alt="" fill sizes="56px" className="object-contain p-1" /> : <Package className="size-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="tabular block text-[15px] font-bold">{o.number}</span>
                  <span className="block truncate text-[13px] text-muted">
                    {formatDate(o.createdAt, false)} · {o.items > 1 ? t("{n} articles", { n: o.items }) : t("1 article")} · {o.names.join(", ")}
                  </span>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${tone[o.status]}`}>{t(STATUS_LABELS[o.status])}</span>
                </span>
                <span className="tabular hidden text-[15px] font-bold sm:block">{formatPrice(o.total)}</span>
                <ChevronRight className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
        {loggedIn && (
          <Link href="/compte" className="mt-2 inline-flex text-[14px] font-semibold text-accent-ink hover:underline">
            {t("Voir toutes mes commandes")}
          </Link>
        )}
      </section>
      {!loggedIn && variant === "page" && <KeepOrdersCta />}
    </div>
  );
}
