import type { Metadata } from "next";
import { Search } from "lucide-react";
import { requireOwner } from "@/lib/auth";
import { AUDIT_LABELS, listAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Journal d'activité" };

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireOwner();
  const { q = "" } = await searchParams;
  const entries = await listAudit((await getDb()).query, { search: q, limit: 300 });
  return (
    <>
      <PageHeader title="Journal d'activité" subtitle="Qui a fait quoi, et quand. Les 300 dernières actions du back-office." />
      <form className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input name="q" defaultValue={q} placeholder="Personne, produit, commande, action…" className="field !h-10 !pl-10 text-sm" aria-label="Rechercher dans le journal" />
      </form>
      <Card>
        {entries.length ? (
          <ul className="divide-y divide-line text-sm">
            {entries.map((e) => (
              <li key={e.id} className="grid gap-x-4 gap-y-0.5 px-5 py-3 sm:grid-cols-[170px_1fr_auto]">
                <span className="text-xs text-muted sm:text-sm">{formatDate(e.createdAt)}</span>
                <span className="min-w-0">
                  <span className="font-semibold">{AUDIT_LABELS[e.action] ?? e.action}</span>
                  {e.target && <span className="text-ink/80"> · {e.target}</span>}
                  {e.details && <span className="block text-xs text-muted">{e.details}</span>}
                </span>
                <span className="truncate text-xs text-muted sm:text-right sm:text-sm">{e.adminEmail || "—"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-12 text-center text-sm text-muted">{q ? "Aucun résultat." : "Chaque action effectuée dans le back-office sera enregistrée ici."}</p>
        )}
      </Card>
    </>
  );
}
