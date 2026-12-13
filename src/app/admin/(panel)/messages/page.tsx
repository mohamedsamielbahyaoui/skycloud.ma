import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { Mail, Phone } from "lucide-react";
import { getDb } from "@/lib/db";
import { formatDate, telLink, whatsappUrl } from "@/lib/format";
import { WhatsAppIcon } from "@/components/Icon";
import { Card, PageHeader } from "@/components/admin/ui";
import { MessageStatusButton } from "@/components/admin/MessageTools";

export const metadata: Metadata = { title: "Messages" };

type Msg = { id: number; name: string; phone: string; email: string; subject: string; body: string; status: string; handled_by: string; handled_at: Date | null; created_at: Date };
const TABS = [
  ["", "À traiter"],
  ["traites", "Traités"],
  ["tous", "Tous"],
] as const;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ vue?: string; id?: string }> }) {
  const { vue = "", id } = await searchParams;
  const db = await getDb();
  const where = vue === "traites" ? "WHERE status = 'traite'" : vue === "tous" ? "" : "WHERE status = 'nouveau'";
  const [list, [counts]] = await Promise.all([
    db.query<Msg>(`SELECT * FROM messages ${where} ORDER BY created_at DESC LIMIT 300`),
    db.query<{ open: number; done: number; total: number }>(`SELECT count(*) FILTER (WHERE status = 'nouveau') AS open, count(*) FILTER (WHERE status = 'traite') AS done, count(*) AS total FROM messages`),
  ]);
  const n = { "": counts.open, traites: counts.done, tous: counts.total } as Record<string, number>;
  const sel = (id && /^\d+$/.test(id) ? (await db.query<Msg>(`SELECT * FROM messages WHERE id = $1`, [Number(id)]))[0] : undefined) ?? list[0];
  const href = (x: Record<string, string>) => `/admin/messages?${new URLSearchParams({ ...(vue && { vue }), ...x })}`;
  const wa = sel?.phone ? `212${sel.phone.replace(/\D/g, "").replace(/^0/, "")}` : "";
  return (
    <>
      <PageHeader title="Messages" subtitle="Demandes reçues par le site : contact, devis et devis caméras." />
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-line" aria-label="Vues">
        {TABS.map(([v, label]) => (
          <Link key={v} href={`/admin/messages${v ? `?vue=${v}` : ""}`} className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-[13.5px] font-semibold transition ${vue === v ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {label} <span className={`tabular rounded-full px-1.5 text-[11px] ${vue === v ? "bg-accent text-on-accent" : "bg-surface text-muted"}`}>{n[v]}</span>
          </Link>
        ))}
      </nav>
      {list.length || sel ? (
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <Card className="h-fit overflow-hidden">
            <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto">
              {list.map((m) => (
                <li key={m.id}>
                  <Link href={href({ id: String(m.id) })} className={`block px-4 py-3 transition ${sel?.id === m.id ? "bg-accent-soft" : "hover:bg-surface"}`}>
                    <p className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-semibold">{m.name}</span>
                      {m.status === "nouveau" && <span className="size-2 shrink-0 rounded-full bg-highlight" aria-label="à traiter" />}
                    </p>
                    <p className="truncate text-[13px] text-ink/80">{m.subject || "Sans objet"}</p>
                    <p className="text-xs text-muted">{formatDate(new Date(m.created_at).toISOString())}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          {sel && (
            <Card className="p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold">{sel.subject || "Sans objet"}</h2>
                  <p className="text-sm text-muted">
                    {sel.name}
                    {sel.phone && <span className="tabular"> · {sel.phone}</span>}
                    {sel.email && ` · ${sel.email}`} · {formatDate(new Date(sel.created_at).toISOString())}
                  </p>
                </div>
                <MessageStatusButton id={sel.id} done={sel.status === "traite"} />
              </div>
              <p className="mt-5 whitespace-pre-line rounded-btn bg-surface p-4 text-[15px] leading-relaxed">{sel.body}</p>
              {sel.status === "traite" && sel.handled_at && (
                <p className="mt-2 text-xs text-muted">
                  Traité le {formatDate(new Date(sel.handled_at).toISOString())}
                  {sel.handled_by && ` par ${sel.handled_by}`}
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                {sel.phone && (
                  <>
                    <a href={whatsappUrl(wa, `Bonjour ${sel.name}, merci pour votre message${sel.subject ? ` (« ${sel.subject} »)` : ""}. `)} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-btn bg-[#0D7A3E] px-4 text-[13px] font-semibold text-white hover:bg-[#0A6534]">
                      <WhatsAppIcon className="size-4" /> Répondre sur WhatsApp
                    </a>
                    <a href={telLink(sel.phone)} className="inline-flex h-10 items-center gap-2 rounded-btn bg-ink px-4 text-[13px] font-semibold text-white hover:bg-accent">
                      <Phone className="size-4" /> Appeler
                    </a>
                  </>
                )}
                {sel.email && (
                  <a href={`mailto:${sel.email}?subject=${encodeURIComponent(`Re : ${sel.subject || "votre message"}`)}&body=${encodeURIComponent(`Bonjour ${sel.name},\n\n`)}`} className="inline-flex h-10 items-center gap-2 rounded-btn bg-white px-4 text-[13px] font-semibold ring-1 ring-line hover:ring-ink/40">
                    <Mail className="size-4" /> Répondre par e-mail
                  </a>
                )}
              </div>
            </Card>
          )}
        </div>
      ) : (
        <Card>
          <p className="px-5 py-14 text-center text-sm text-muted">{vue ? "Aucun message dans cette vue." : "Rien à traiter. Les messages du formulaire de contact apparaîtront ici."}</p>
        </Card>
      )}
    </>
  );
}
