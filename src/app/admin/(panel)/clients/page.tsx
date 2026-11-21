import type { Metadata } from "next";
import Link from "next/link";
import { Download, Phone, Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { fromCents, getDb } from "@/lib/db";
import { formatDate, formatPrice, telLink } from "@/lib/format";
import { Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Clients" };

type Row = { phone: string; name: string; city: string; n: number; total: number; last: Date };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { q = "" } = await searchParams;
  const like = `%${q.trim()}%`;
  const rows = await (await getDb()).query<Row>(
    `SELECT phone,
            (array_agg(customer_name ORDER BY created_at DESC))[1] AS name,
            (array_agg(city ORDER BY created_at DESC))[1] AS city,
            count(*)::int AS n,
            coalesce(sum(total_cents) FILTER (WHERE status <> 'annulee'), 0)::int AS total,
            max(created_at) AS last
     FROM orders WHERE ($1 = '%%' OR phone ILIKE $1 OR customer_name ILIKE $1 OR city ILIKE $1)
     GROUP BY phone ORDER BY max(created_at) DESC LIMIT 500`,
    [like],
  );
  return (
    <>
      <PageHeader title="Clients" subtitle="Les personnes ayant commandé, regroupées par numéro de téléphone.">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- téléchargement de fichier */}
        <a href="/admin/export/clients" className="inline-flex h-10 items-center gap-2 rounded-btn bg-white px-4 text-[13.5px] font-semibold ring-1 ring-line transition hover:ring-ink/40">
          <Download className="size-4" /> Exporter (CSV)
        </a>
      </PageHeader>
      <form className="relative mb-4 w-full sm:w-80">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input name="q" defaultValue={q} placeholder="Nom, téléphone, ville…" className="field !h-10 !pl-10 text-sm" aria-label="Rechercher un client" />
      </form>
      <Card>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((c) => (
              <li key={c.phone} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3.5 md:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-semibold">{c.name}</p>
                  <p className="tabular text-[13px] text-muted">
                    {c.phone}
                    {c.city && ` · ${c.city}`} · dernière commande le {formatDate(new Date(c.last).toISOString(), false)}
                  </p>
                </div>
                <p className="tabular text-right text-[13.5px]">
                  <span className="block font-bold">{formatPrice(fromCents(c.total))}</span>
                  <span className="text-muted">
                    {c.n} commande{c.n > 1 ? "s" : ""}
                  </span>
                </p>
                <div className="flex gap-2">
                  <a href={telLink(c.phone)} className="grid size-9 place-items-center rounded-btn bg-surface transition hover:bg-line" aria-label={`Appeler ${c.name}`}>
                    <Phone className="size-4" />
                  </a>
                  <Link href={`/admin/commandes?q=${encodeURIComponent(c.phone)}`} className="inline-flex h-9 items-center rounded-btn bg-surface px-3 text-[13px] font-semibold transition hover:bg-line">
                    Commandes
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-14 text-center text-sm text-muted">{q ? "Aucun client ne correspond." : "Aucun client pour le moment : ils apparaîtront ici dès la première commande."}</p>
        )}
      </Card>
    </>
  );
}
