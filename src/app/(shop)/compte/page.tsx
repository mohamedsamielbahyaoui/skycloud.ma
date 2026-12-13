import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { ChevronRight, LogOut, Package } from "lucide-react";
import { logoutCustomerAction } from "@/app/actions/account";
import { getCustomer } from "@/lib/customer";
import { fromCents, getDb } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { getLang, t } from "@/lib/i18n";
import { STATUS_LABELS, type OrderStatus } from "@/lib/order-status";
import { Breadcrumb } from "@/components/shop/Listing";
import { AuthCard, DeletionRequest, ProfileForm } from "@/components/shop/AccountForms";
import { SessionOrders } from "@/components/shop/SessionOrders";

export const metadata: Metadata = { title: "Mon compte", robots: { index: false }, alternates: { canonical: null } };

type Row = { number: string; public_token: string; status: OrderStatus; total_cents: number; created_at: Date; n: number };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ suite?: string; inscription?: string }> }) {
  await getLang();
  const me = await getCustomer();
  if (!me)
    return (
      <div className="container-x pt-5 md:pt-8">
        <h1 className="text-center text-[26px] font-bold tracking-[-0.015em] md:text-[34px]">{t("Mon compte")}</h1>
        <p className="mx-auto mt-2 max-w-md text-center text-[15px] text-muted">{t("Retrouvez vos commandes et commandez plus vite, sans ressaisir vos coordonnées.")}</p>
        <AuthCard next={(await searchParams).suite} initialTab={(await searchParams).inscription ? "register" : "login"} />
        <SessionOrders loggedIn={false} variant="compact" />
      </div>
    );

  const orders = await (await getDb()).query<Row>(
    `SELECT o.number, o.public_token, o.status, o.total_cents, o.created_at, (SELECT coalesce(sum(qty),0) FROM order_items WHERE order_id = o.id) AS n
     FROM orders o WHERE o.customer_id = $1 ORDER BY o.created_at DESC LIMIT 100`,
    [me.id],
  );
  const tone: Record<OrderStatus, string> = { nouvelle: "bg-accent-soft text-accent-ink", confirmee: "bg-emerald-50 text-success", expediee: "bg-emerald-50 text-success", livree: "bg-surface text-ink", annulee: "bg-red-50 text-danger" };
  return (
    <div className="container-x max-w-[900px] pt-5 md:pt-7">
      <Breadcrumb items={[{ label: t("Mon compte") }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-[-0.015em] md:text-[34px]">{t("Bonjour {name}", { name: me.name.split(" ")[0] })}</h1>
        <form action={logoutCustomerAction}>
          <button className="btn btn-outline h-10 px-4 text-[14px]">
            <LogOut className="size-4 rtl:-scale-x-100" /> {t("Se déconnecter")}
          </button>
        </form>
      </div>

      <section className="mt-6 rounded-card bg-white p-5 shadow-pop md:p-7">
        <h2 className="text-[18px] font-bold">{t("Mes commandes")}</h2>
        {orders.length ? (
          <ul className="mt-3 divide-y divide-line">
            {orders.map((o) => (
              <li key={o.number}>
                <Link href={`/commande/confirmation/${o.public_token}`} className="group flex items-center gap-3 py-3.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                    <Package className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="tabular block text-[15px] font-bold">{o.number}</span>
                    <span className="block text-[13px] text-muted">
                      {formatDate(new Date(o.created_at).toISOString(), false)} · {o.n > 1 ? t("{n} articles", { n: o.n }) : t("1 article")}
                    </span>
                  </span>
                  <span className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${tone[o.status]}`}>{t(STATUS_LABELS[o.status])}</span>
                  <span className="tabular hidden text-[15px] font-bold sm:block">{formatPrice(fromCents(o.total_cents))}</span>
                  <ChevronRight className="size-5 text-muted transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 rounded-[18px] bg-surface px-5 py-8 text-center">
            <p className="text-[15px] font-semibold">{t("Aucune commande pour le moment")}</p>
            <p className="mt-1 text-[13.5px] text-muted">{t("Vos prochaines commandes apparaîtront ici.")}</p>
            <Link href="/boutique" className="btn btn-primary mt-4">
              {t("Voir le catalogue")}
            </Link>
          </div>
        )}
      </section>

      <section className="mt-5 rounded-card bg-white p-5 shadow-pop md:p-7">
        <h2 className="text-[18px] font-bold">{t("Mes informations")}</h2>
        <p className="mb-4 mt-1 text-[13.5px] text-muted">{t("Elles pré-remplissent le formulaire de commande.")}</p>
        <ProfileForm customer={{ name: me.name, phone: me.phone, email: me.email, city: me.city, address: me.address, marketingOptin: !!me.marketingOptin }} />
      </section>

      <section className="mt-5 rounded-card bg-white p-5 shadow-pop md:p-7">
        <h2 className="mb-3 text-[18px] font-bold">{t("Mes données")}</h2>
        <DeletionRequest pending={me.deletionPending} />
      </section>
    </div>
  );
}
