import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone, Printer, StickyNote } from "lucide-react";
import { getDb } from "@/lib/db";
import { getOrder } from "@/lib/orders";
import { formatDate, formatPrice, telLink, whatsappUrl } from "@/lib/format";
import { WhatsAppIcon } from "@/components/Icon";
import { Card, DemoTag, StatusBadge } from "@/components/admin/ui";
import { OrderStatusControl } from "@/components/admin/OrderStatusControl";
import { OrderMoney, OrderNote } from "@/components/admin/OrderTools";

export const metadata: Metadata = { title: "Commande" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const order = await getOrder((await getDb()).query, "id", id);
  if (!order) notFound();
  const wa = `212${order.phone.slice(1)}`;
  return (
    <>
      <div className="print:hidden">
      <Link href="/admin/commandes" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink print:hidden">
        <ArrowLeft className="size-4" /> Toutes les commandes
      </Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="tabular flex flex-wrap items-center gap-3 text-2xl font-extrabold md:text-[28px]">
            Commande {order.number} <StatusBadge status={order.status} /> {order.isDemo && <DemoTag />}
          </h1>
          <p className="mt-1 text-sm text-muted">Passée le {formatDate(order.createdAt)}</p>
        </div>
        <a href={`/admin/bon/${order.id}?print=1`} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-btn bg-white px-4 text-[13.5px] font-semibold ring-1 ring-line transition hover:ring-ink/40">
          <Printer className="size-4" /> Bon de commande
        </a>
      </div>

      {order.isDemo && <p className="mb-5 rounded-btn bg-highlight-soft px-4 py-3 text-sm font-medium">Commande fictive passée sur le site de démonstration : ne pas préparer ni expédier.</p>}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Card className="p-5 print:hidden">
            <h2 className="mb-3 font-extrabold">Statut de la commande</h2>
            <OrderStatusControl id={order.id} status={order.status} />
          </Card>
          <Card className="p-5">
            <OrderMoney id={order.id} status={order.status} paidAt={order.paidAt} returnedAt={order.returnedAt} isDemo={order.isDemo} />
          </Card>
          <Card>
            <h2 className="border-b border-line px-5 py-4 font-extrabold">Articles</h2>
            <ul className="divide-y divide-line">
              {order.items.map((it) => (
                <li key={it.slug} className="flex items-center gap-3.5 px-5 py-3.5">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-[10px] bg-surface">{it.image && <Image src={it.image} alt="" fill sizes="56px" className="object-contain p-1 mix-blend-multiply" />}</span>
                  <span className="min-w-0 flex-1">
                    <Link href={`/produit/${it.slug}`} target="_blank" className="line-clamp-2 text-sm font-semibold hover:underline">
                      {it.name}
                    </Link>
                    <span className="tabular text-xs text-muted">
                      {it.qty} × {formatPrice(it.unitPrice)}
                    </span>
                  </span>
                  <span className="tabular text-sm font-bold">{formatPrice(it.unitPrice * it.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-line p-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Sous-total</dt>
                <dd className="tabular font-semibold">{formatPrice(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Livraison · {order.zoneName}</dt>
                <dd className="tabular font-semibold">{order.shipping === 0 ? "Offerte" : formatPrice(order.shipping)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Code {order.promoCode}</dt>
                  <dd className="tabular font-semibold">−{formatPrice(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-3 text-base">
                <dt className="font-extrabold">À encaisser à la livraison</dt>
                <dd className="tabular font-extrabold">{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </Card>
        </div>

        <Card className="h-fit p-5">
          <h2 className="font-extrabold">Client</h2>
          <p className="mt-3 text-[15px] font-semibold">{order.customerName}</p>
          <p className="tabular mt-1 flex items-center gap-2 text-sm text-muted">
            <Phone className="size-4" /> {order.phone}
          </p>
          <p className="mt-2 flex items-start gap-2 text-sm text-muted">
            <MapPin className="mt-0.5 size-4 shrink-0" />
            <span>
              {order.address}
              <br />
              {order.city}
            </span>
          </p>
          {order.note && (
            <p className="mt-3 flex items-start gap-2 rounded-btn bg-surface p-3 text-sm">
              <StickyNote className="mt-0.5 size-4 shrink-0 text-muted" /> {order.note}
            </p>
          )}
          {!order.isDemo && (
            <div className="mt-4 grid grid-cols-2 gap-2 print:hidden">
              <a href={telLink(order.phone)} className="flex h-10 items-center justify-center gap-2 rounded-btn bg-ink text-[13px] font-semibold text-white transition hover:bg-accent">
                <Phone className="size-4" /> Appeler
              </a>
              <a href={whatsappUrl(wa, `Bonjour ${order.customerName}, nous confirmons votre commande ${order.number} (${formatPrice(order.total)}).`)} target="_blank" rel="noopener" className="flex h-10 items-center justify-center gap-2 rounded-btn bg-[#0D7A3E] text-[13px] font-semibold text-white transition hover:bg-[#0A6534]">
                <WhatsAppIcon className="size-4" /> WhatsApp
              </a>
            </div>
          )}
          <div className="mt-5 border-t border-line pt-4">
            <OrderNote id={order.id} note={order.adminNote} />
          </div>
        </Card>
      </div>
      </div>
    </>
  );
}
