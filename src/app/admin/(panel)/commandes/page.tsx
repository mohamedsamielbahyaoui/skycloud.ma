import type { Metadata } from "next";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import Link from "next/link";
import { Search } from "lucide-react";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/store";
import {
  listOrders,
  ORDER_STATUSES,
  STATUS_LABELS,
  type OrderStatus,
} from "@/lib/orders";
import { formatDate, formatPrice } from "@/lib/format";
import { Card, DemoTag, PageHeader, StatusBadge } from "@/components/admin/ui";
import { OrdersBulkBar } from "@/components/admin/OrderTools";

export const metadata: Metadata = { title: "Commandes" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ statut?: string; q?: string; vue?: string }>;
}) {
  const { statut, q, vue } = await searchParams;
  const unpaid = vue === "a-encaisser";
  const status = ORDER_STATUSES.includes(statut as OrderStatus)
    ? (statut as OrderStatus)
    : undefined;
  const db = await getDb();
  const [orders, counts] = await Promise.all([
    listOrders(db.query, { status, search: q, unpaid, includeDemo: isDemoMode() }),
    db.query<{ status: OrderStatus; n: number }>(
      `SELECT status, count(*)::int AS n FROM orders GROUP BY status`,
    ),
  ]);
  const [{ n: unpaidCount }] = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM orders WHERE status IN ('expediee','livree') AND paid_at IS NULL AND returned_at IS NULL${isDemoMode() ? "" : " AND NOT is_demo"}`,
  );
  const countOf = (s: OrderStatus) =>
    counts.find((c) => c.status === s)?.n ?? 0;
  const total = counts.reduce((a, c) => a + c.n, 0);
  const tab = (href: string, label: string, n: number, active: boolean) => (
    <Link
      key={href}
      href={href}
      className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${active ? "bg-ink text-white" : "bg-white ring-1 ring-line hover:ring-ink/40"}`}
    >
      {label}{" "}
      <span
        className={`tabular text-[11px] ${active ? "text-white/70" : "text-muted"}`}
      >
        {n}
      </span>
    </Link>
  );
  return (
    <>
      <AutoRefresh />
      <PageHeader
        title="Commandes"
        subtitle="Confirmez par téléphone, puis faites avancer le statut."
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-1 gap-2 overflow-x-auto pb-1">
          {tab("/admin/commandes", "Toutes", total, !status && !unpaid)}
          {tab("/admin/commandes?vue=a-encaisser", "À encaisser", unpaidCount, unpaid)}
          {ORDER_STATUSES.map((s) =>
            tab(
              `/admin/commandes?statut=${s}`,
              STATUS_LABELS[s],
              countOf(s),
              status === s,
            ),
          )}
        </div>
        <form className="relative w-full sm:w-72">
          {status && <input type="hidden" name="statut" value={status} />}
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            name="q"
            defaultValue={q}
            placeholder="N°, nom, téléphone, ville…"
            className="field !h-10 !pl-10 text-sm"
            aria-label="Rechercher une commande"
          />
        </form>
      </div>
      {orders.length > 0 && <OrdersBulkBar />}
      <Card className="overflow-x-auto">
        {orders.length > 0 && (
          <ul className="divide-y divide-line md:hidden">
            {orders.map((o) => (
              <li key={o.id} className="relative px-4 py-3.5 active:bg-surface">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/admin/commandes/${o.id}`}
                    className="tabular flex items-center gap-2 text-[15px] font-bold after:absolute after:inset-0"
                  >
                    {o.number} {o.isDemo && <DemoTag />}
                  </Link>
                  <StatusBadge status={o.status} />
                </div>
                <div className="mt-1.5 flex items-end justify-between gap-3">
                  <p className="min-w-0 text-[13.5px] leading-snug">
                    <span className="block truncate font-medium">
                      {o.customerName}
                    </span>
                    <span className="tabular text-muted">
                      {o.phone} · {o.city}
                    </span>
                    <span className="block text-xs text-muted">
                      {formatDate(o.createdAt)} · {o.itemCount} article
                      {o.itemCount > 1 ? "s" : ""}
                    </span>
                  </p>
                  <span className="tabular shrink-0 text-[15px] font-bold">
                    {formatPrice(o.total)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {orders.length ? (
          <table className="w-full min-w-[720px] text-sm max-md:hidden">
            <thead className="border-b border-line text-left text-[11.5px] uppercase tracking-wider text-muted">
              <tr>
                <th className="w-10 py-3 pl-5" />
                <th className="px-3 py-3 font-bold">Commande</th>
                <th className="px-3 py-3 font-bold">Client</th>
                <th className="px-3 py-3 font-bold">Ville</th>
                <th className="px-3 py-3 text-center font-bold">Articles</th>
                <th className="px-3 py-3 font-bold">Statut</th>
                <th className="px-5 py-3 text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr
                  key={o.id}
                  className="group relative transition hover:bg-surface"
                >
                  <td className="relative z-10 py-3.5 pl-5">
                    <input type="checkbox" name="ids" value={o.id} form="bulk-orders" className="size-4 accent-[var(--accent)]" aria-label={`Sélectionner ${o.number}`} />
                  </td>
                  <td className="px-3 py-3.5">
                    <Link
                      href={`/admin/commandes/${o.id}`}
                      className="tabular flex items-center gap-2 font-bold after:absolute after:inset-0"
                    >
                      {o.number} {o.isDemo && <DemoTag />}
                    </Link>
                    <span className="text-xs text-muted">
                      {formatDate(o.createdAt)}
                    </span>
                  </td>
                  <td className="px-3 py-3.5">
                    <span className="block font-medium">{o.customerName}</span>
                    <span className="tabular text-xs text-muted">
                      {o.phone}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-muted">{o.city}</td>
                  <td className="tabular px-3 py-3.5 text-center">
                    {o.itemCount}
                  </td>
                  <td className="px-3 py-3.5">
                    <StatusBadge status={o.status} />
                    {o.returnedAt ? (
                      <span className="ms-1.5 rounded bg-surface px-1.5 py-px text-[11px] font-semibold text-muted">retour</span>
                    ) : o.paidAt ? (
                      <span className="ms-1.5 rounded bg-emerald-50 px-1.5 py-px text-[11px] font-semibold text-success">encaissé</span>
                    ) : null}
                  </td>
                  <td className="tabular px-5 py-3.5 text-right font-bold">
                    {formatPrice(o.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-5 py-14 text-center text-sm text-muted">
            Aucune commande ne correspond.
          </p>
        )}
      </Card>
    </>
  );
}
