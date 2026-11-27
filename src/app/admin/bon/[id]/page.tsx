import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getOrder } from "@/lib/orders";
import { getStore } from "@/lib/store";
import { formatDate, formatPrice } from "@/lib/format";
import { BonToolbar } from "@/components/admin/BonToolbar";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ print?: string }> };

/** Le titre sert aussi de nom de fichier quand on choisit « Enregistrer en PDF ». */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = Number((await params).id);
  const order = Number.isInteger(id) ? await getOrder((await getDb()).query, "id", id) : null;
  return { title: { absolute: order ? `Bon de commande ${order.number}` : "Bon de commande" }, robots: { index: false, follow: false } };
}

/** 0612345678 → 06 12 34 56 78 ; 212612345678 → 06 12 34 56 78 */
function phone(p: string) {
  const d = p.replace(/\D/g, "").replace(/^212/, "0");
  return /^\d{10}$/.test(d) ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : p;
}

/** Bon de commande imprimable (A4), une page par commande, hors de la mise en page du back-office. */
export default async function BonDeCommande({ params, searchParams }: Props) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const db = await getDb();
  const [order, store, { print }] = await Promise.all([getOrder(db.query, "id", id), getStore(), searchParams]);
  if (!order) notFound();
  const skus = new Map(
    (await db.query<{ slug: string; sku: string | null }>(`SELECT slug, sku FROM products WHERE slug = ANY($1::text[])`, [order.items.map((i) => i.slug)])).map((r) => [r.slug, r.sku]),
  );
  const biz = store.contact.business ?? {};
  const pickup = order.zoneName === "Retrait en magasin";
  const phones = [store.contact.phone, store.contact.whatsapp && phone(store.contact.whatsapp)].filter((v, i, a) => v && a.indexOf(v) === i).map((v) => phone(v as string));
  const legal = [biz.ice && `ICE ${biz.ice}`, biz.rc && `RC ${biz.rc}`, biz.taxId && `IF ${biz.taxId}`].filter(Boolean).join(" · ");

  return (
    <div className="min-h-screen bg-[#EEF1F5] text-ink print:bg-white">
      <style>{`@page { size: A4; margin: 12mm; }`}</style>
      <BonToolbar orderId={order.id} autoPrint={print === "1"} />
      <article className="mx-auto my-6 w-full max-w-[210mm] bg-white p-[12mm] text-[13px] leading-snug shadow-sm [print-color-adjust:exact] [-webkit-print-color-adjust:exact] print:m-0 print:max-w-none print:p-0 print:shadow-none">
        {/* En-tête */}
        <header className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            {store.identity.logoLight ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.identity.logoLight} alt={store.identity.name} className="h-16 w-auto max-w-[260px] object-contain" />
            ) : (
              <p className="text-[26px] font-extrabold tracking-[-0.02em] text-accent">{store.identity.name}</p>
            )}
            {store.identity.tagline && <p className="mt-1 text-[11.5px] text-muted">{store.identity.tagline}</p>}
          </div>
          <div className="text-right">
            <p className="text-[24px] font-extrabold tracking-[-0.01em]">Bon de commande</p>
            <p className="tabular mt-1 font-mono text-[15px] font-bold">{order.number}</p>
            <p className="mt-0.5 text-muted">{formatDate(order.createdAt)}</p>
            {order.isDemo && <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Commande fictive (démonstration)</p>}
          </div>
        </header>
        <div className="mt-5 h-[2px] bg-accent" />

        {/* Vendeur / client */}
        <section className="mt-6 grid grid-cols-2 gap-5">
          <div className="rounded-xl border border-line p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Vendeur</p>
            <p className="mt-1.5 font-bold">{biz.company || store.identity.name}</p>
            {store.contact.address && <p>{store.contact.address}</p>}
            {phones.length > 0 && <p className="tabular">{phones.join(" · ")}</p>}
            {store.contact.email && <p>{store.contact.email}</p>}
            {legal && <p className="mt-1.5 text-[11.5px] text-muted">{legal}</p>}
          </div>
          <div className="rounded-xl border border-line p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Client</p>
            <p className="mt-1.5 font-bold">{order.customerName}</p>
            <p className="tabular">{phone(order.phone)}</p>
            <p>{pickup ? "Retrait en magasin" : [order.address, order.city].filter(Boolean).join(", ")}</p>
            {!pickup && order.zoneName && <p className="text-muted">Zone : {order.zoneName}</p>}
            {order.note && <p className="mt-1 italic">{order.note}</p>}
          </div>
        </section>

        {/* Articles */}
        <table className="mt-7 w-full border-collapse">
          <thead>
            <tr className="border-b border-line text-left text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
              <th className="py-2.5 pr-3">Article</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-center">Qté</th>
              <th className="whitespace-nowrap py-2.5 pl-4 text-right">Prix unitaire</th>
              <th className="whitespace-nowrap py-2.5 pl-4 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it) => (
              <tr key={it.slug} className="border-b border-line align-top">
                <td className="py-3 pr-3">
                  <p className="font-medium">{it.name}</p>
                  {skus.get(it.slug) && <p className="mt-0.5 break-all text-[11px] text-muted">{skus.get(it.slug)}</p>}
                </td>
                <td className="tabular px-3 py-3 text-center">{it.qty}</td>
                <td className="tabular whitespace-nowrap py-3 pl-4 text-right">{formatPrice(it.unitPrice)}</td>
                <td className="tabular whitespace-nowrap py-3 pl-4 text-right font-medium">{formatPrice(it.unitPrice * it.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totaux */}
        <div className="ml-auto mt-4 w-[290px] space-y-1.5">
          <p className="flex justify-between">
            <span>Sous-total</span> <span className="tabular">{formatPrice(order.subtotal)}</span>
          </p>
          <p className="flex justify-between">
            <span>{pickup ? "Retrait en magasin" : "Livraison"}</span> <span className="tabular">{order.shipping === 0 ? "Offerte" : formatPrice(order.shipping)}</span>
          </p>
          {order.discount > 0 && (
            <p className="flex justify-between">
              <span>Réduction{order.promoCode ? ` (${order.promoCode})` : ""}</span> <span className="tabular">−{formatPrice(order.discount)}</span>
            </p>
          )}
          <p className="flex justify-between border-t-2 border-ink pt-2 text-[17px] font-extrabold">
            <span>Total à payer</span> <span className="tabular">{formatPrice(order.total)}</span>
          </p>
        </div>

        {/* Paiement */}
        <p className="mt-7 rounded-xl border border-accent/25 bg-accent-soft px-4 py-3 font-semibold">
          {order.paidAt
            ? `Commande réglée le ${formatDate(order.paidAt, false)} : ${formatPrice(order.total)}`
            : pickup
              ? `Paiement au retrait en magasin : montant à encaisser ${formatPrice(order.total)}`
              : `Paiement à la livraison : montant à encaisser ${formatPrice(order.total)}`}
        </p>

        {/* Signatures */}
        <div className="mt-16 grid grid-cols-2 gap-10 text-muted">
          <p className="border-t border-dashed border-ink/40 pt-2">{pickup ? "Signature du vendeur" : "Signature du livreur"}</p>
          <p className="border-t border-dashed border-ink/40 pt-2">Signature du client</p>
        </div>

        <footer className="mt-12 border-t border-line pt-3 text-center text-[11px] text-muted">
          {[store.identity.name, store.contact.address, store.domain].filter(Boolean).join(" · ")}
        </footer>
      </article>
    </div>
  );
}
