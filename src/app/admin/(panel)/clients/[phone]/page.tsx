import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listOrders } from "@/lib/orders";
import { formatDate, formatPrice, telLink, whatsappUrl } from "@/lib/format";
import { WhatsAppIcon } from "@/components/Icon";
import { Card, DemoTag, StatusBadge } from "@/components/admin/ui";
import { Kpi } from "@/components/admin/charts";
import { DeleteAccountButton } from "@/components/admin/ClientActions";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: { params: Promise<{ phone: string }> }) {
  await requireManager();
  const phone = decodeURIComponent((await params).phone);
  if (!/^[+\d ]{6,20}$/.test(phone)) notFound();
  const db = await getDb();
  const [orders, [account]] = await Promise.all([
    listOrders(db.query, { search: phone, limit: 500 }).then((l) => l.filter((o) => o.phone === phone)),
    db.query<{ id: number; name: string; city: string; address: string; marketing_optin: boolean; created_at: Date }>(`SELECT id, name, city, address, marketing_optin, created_at FROM customers WHERE phone = $1`, [phone]),
  ]);
  if (!orders.length && !account) notFound();
  const valid = orders.filter((o) => o.status !== "annulee");
  const spent = valid.reduce((a, o) => a + o.total, 0);
  const name = account?.name ?? orders[0]?.customerName ?? phone;
  const addresses = [...new Set(orders.filter((o) => o.city).map((o) => `${o.address}, ${o.city}`))];
  const wa = `212${phone.replace(/\D/g, "").replace(/^0/, "")}`;
  return (
    <>
      <Link href="/admin/clients" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Tous les clients
      </Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold md:text-[28px]">{name}</h1>
          <p className="tabular mt-1 text-sm text-muted">
            {phone} · {account ? `compte créé le ${formatDate(new Date(account.created_at).toISOString(), false)}` : "client sans compte"}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={telLink(phone)} className="inline-flex h-10 items-center gap-2 rounded-btn bg-ink px-4 text-[13px] font-semibold text-white hover:bg-accent">
            <Phone className="size-4" /> Appeler
          </a>
          <a href={whatsappUrl(wa, `Bonjour ${name},`)} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-btn bg-[#0D7A3E] px-4 text-[13px] font-semibold text-white hover:bg-[#0A6534]">
            <WhatsAppIcon className="size-4" /> WhatsApp
          </a>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Total dépensé" value={formatPrice(Math.round(spent))} />
        <Kpi label="Commandes" value={String(orders.length)} hint={orders.length - valid.length ? `dont ${orders.length - valid.length} annulée(s)` : undefined} />
        <Kpi label="Panier moyen" value={formatPrice(valid.length ? Math.round(spent / valid.length) : 0)} />
        <Kpi label="Dernière commande" value={orders[0] ? formatDate(orders[0].createdAt, false) : "—"} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <h2 className="border-b border-line px-5 py-4 font-extrabold">Historique des commandes</h2>
          {orders.length ? (
            <ul className="divide-y divide-line">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/commandes/${o.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-surface">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <span className="tabular">{o.number}</span> {o.isDemo && <DemoTag />}
                      </p>
                      <p className="text-xs text-muted">
                        {formatDate(o.createdAt)} · {o.itemCount} article{o.itemCount > 1 ? "s" : ""}
                      </p>
                    </div>
                    <StatusBadge status={o.status} />
                    <span className="tabular w-24 text-right text-sm font-bold">{formatPrice(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-muted">Aucune commande pour le moment.</p>
          )}
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 font-extrabold">Adresses de livraison</h2>
            {addresses.length || account?.address ? (
              <ul className="space-y-2 text-sm">
                {[...new Set([...(account?.address ? [`${account.address}${account.city ? `, ${account.city}` : ""}`] : []), ...addresses])].map((a) => (
                  <li key={a} className="flex items-start gap-2 text-ink/80">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-muted" /> {a}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Aucune adresse enregistrée.</p>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 font-extrabold">Communications commerciales</h2>
            {account ? (
              <p className={`text-sm font-semibold ${account.marketing_optin ? "text-success" : "text-muted"}`}>
                {account.marketing_optin ? "✓ Accepte de recevoir les offres" : "✗ Ne souhaite pas recevoir d'offres"}
              </p>
            ) : (
              <p className="text-sm text-muted">Pas de compte : aucun accord enregistré. Ne pas envoyer d&apos;offres.</p>
            )}
            <p className="mt-1 text-xs text-muted">Choix du client, modifiable uniquement par lui depuis son compte.</p>
          </Card>
          {account && (
            <Card className="p-5">
              <h2 className="mb-1 font-extrabold">Compte client</h2>
              <p className="mb-3 text-xs text-muted">La suppression efface le compte ; les commandes restent pour les obligations légales.</p>
              <DeleteAccountButton id={account.id} name={name} back="/admin/clients" />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
