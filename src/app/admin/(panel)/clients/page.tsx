import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { Download, Phone, Search } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { fromCents, getDb } from "@/lib/db";
import { formatDate, formatPrice, telLink } from "@/lib/format";
import { Card, PageHeader } from "@/components/admin/ui";
import { CloseRequestButton, DeleteAccountButton } from "@/components/admin/ClientActions";

export const metadata: Metadata = { title: "Clients" };

type Agg = { phone: string; name: string; city: string; n: number; total: number; last: Date };
type Acc = { id: number; phone: string; name: string; city: string; marketing_optin: boolean; created_at: Date };
const TABS = [
  ["", "Tous"],
  ["comptes", "Comptes inscrits"],
  ["sans-compte", "Sans compte"],
  ["offres", "Acceptent les offres"],
  ["suppression", "Demandes de suppression"],
] as const;

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; vue?: string }> }) {
  await requireManager();
  const { q = "", vue = "" } = await searchParams;
  const db = await getDb();
  const [agg, accounts, requests] = await Promise.all([
    db.query<Agg>(
      `SELECT phone,
              (SELECT customer_name FROM orders o2 WHERE o2.phone = orders.phone ORDER BY o2.created_at DESC LIMIT 1) AS name,
              (SELECT city FROM orders o2 WHERE o2.phone = orders.phone ORDER BY o2.created_at DESC LIMIT 1) AS city,
              count(*) AS n,
              coalesce(sum(total_cents) FILTER (WHERE status <> 'annulee'), 0) AS total,
              max(created_at) AS last
       FROM orders GROUP BY phone`,
    ),
    db.query<Acc>(`SELECT id, phone, name, city, marketing_optin, created_at FROM customers`),
    db.query<{ id: number; customer_id: number | null; phone: string; name: string; reason: string; created_at: Date }>(
      `SELECT id, customer_id, phone, name, reason, created_at FROM deletion_requests WHERE status = 'ouverte' ORDER BY created_at`,
    ),
  ]);
  // Un client = un numéro : commandes et compte éventuel réunis
  const byPhone = new Map<string, { phone: string; name: string; city: string; n: number; total: number; last: Date | null; account: Acc | null }>();
  for (const a of agg) byPhone.set(a.phone, { phone: a.phone, name: a.name, city: a.city, n: a.n, total: a.total, last: a.last, account: null });
  for (const c of accounts) {
    const cur = byPhone.get(c.phone);
    if (cur) cur.account = c;
    else byPhone.set(c.phone, { phone: c.phone, name: c.name, city: c.city, n: 0, total: 0, last: null, account: c });
  }
  const all = [...byPhone.values()].sort((a, b) => +(b.last ?? b.account?.created_at ?? 0) - +(a.last ?? a.account?.created_at ?? 0));
  const inTab = (c: (typeof all)[number], v: string) => (v === "comptes" ? !!c.account : v === "sans-compte" ? !c.account : v === "offres" ? !!c.account?.marketing_optin : true);
  const counts: Record<string, number> = Object.fromEntries(TABS.map(([v]) => [v, v === "suppression" ? requests.length : all.filter((c) => inTab(c, v)).length]));
  const t = q.trim().toLowerCase();
  const rows = all.filter((c) => inTab(c, vue) && (!t || `${c.name} ${c.phone} ${c.city}`.toLowerCase().includes(t))).slice(0, 500);

  return (
    <>
      <PageHeader title="Clients" subtitle="Comptes inscrits sur le site et acheteurs sans compte, regroupés par numéro de téléphone.">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- téléchargement de fichier */}
        <a href="/admin/export/clients" className="inline-flex h-10 items-center gap-2 rounded-btn bg-white px-4 text-[13.5px] font-semibold ring-1 ring-line transition hover:ring-ink/40">
          <Download className="size-4" /> Exporter (CSV)
        </a>
      </PageHeader>
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-line" aria-label="Vues">
        {TABS.map(([v, label]) => (
          <Link
            key={v}
            href={`/admin/clients${v ? `?vue=${v}` : ""}`}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-[13.5px] font-semibold transition ${vue === v ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label}
            <span className={`tabular rounded-full px-1.5 text-[11px] ${v === "suppression" && counts[v] ? "bg-danger text-white" : vue === v ? "bg-accent text-on-accent" : "bg-surface text-muted"}`}>{counts[v]}</span>
          </Link>
        ))}
      </nav>

      {vue === "suppression" ? (
        <Card>
          {requests.length ? (
            <ul className="divide-y divide-line">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14.5px] font-semibold">
                      {r.name} <span className="tabular font-normal text-muted">· {r.phone}</span>
                    </p>
                    <p className="text-[13px] text-muted">
                      Demandée le {formatDate(new Date(r.created_at).toISOString())}
                      {r.reason && ` · « ${r.reason} »`}
                    </p>
                  </div>
                  <CloseRequestButton id={r.id} />
                  {r.customer_id && <DeleteAccountButton id={r.customer_id} name={r.name} />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-12 text-center text-sm text-muted">Aucune demande. Les clients peuvent la faire depuis leur compte (loi 09-08).</p>
          )}
        </Card>
      ) : (
        <>
          <form className="relative mb-4 w-full sm:w-80">
            {vue && <input type="hidden" name="vue" value={vue} />}
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input name="q" defaultValue={q} placeholder="Nom, téléphone, ville…" className="field !h-10 !pl-10 text-sm" aria-label="Rechercher un client" />
          </form>
          <Card>
            {rows.length ? (
              <ul className="divide-y divide-line">
                {rows.map((c) => (
                  <li key={c.phone} className="relative flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3.5 transition hover:bg-surface md:px-5">
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/clients/${encodeURIComponent(c.phone)}`} className="flex items-center gap-2 truncate text-[14.5px] font-semibold after:absolute after:inset-0">
                        {c.name}
                        {c.account && <span className="rounded bg-accent-soft px-1.5 py-px text-[11px] font-semibold text-accent-ink">compte</span>}
                        {c.account?.marketing_optin && <span className="rounded bg-emerald-50 px-1.5 py-px text-[11px] font-semibold text-success">offres</span>}
                      </Link>
                      <p className="tabular text-[13px] text-muted">
                        {c.phone}
                        {c.city && ` · ${c.city}`}
                        {c.last ? ` · dernière commande le ${formatDate(new Date(c.last).toISOString(), false)}` : " · aucune commande"}
                      </p>
                    </div>
                    <p className="tabular text-right text-[13.5px]">
                      <span className="block font-bold">{formatPrice(fromCents(c.total))}</span>
                      <span className="text-muted">
                        {c.n} commande{c.n > 1 ? "s" : ""}
                      </span>
                    </p>
                    <a href={telLink(c.phone)} className="relative z-10 grid size-9 place-items-center rounded-btn bg-surface transition hover:bg-line" aria-label={`Appeler ${c.name}`}>
                      <Phone className="size-4" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-14 text-center text-sm text-muted">{q ? "Aucun client ne correspond." : "Aucun client dans cette vue pour le moment."}</p>
            )}
          </Card>
        </>
      )}
    </>
  );
}
