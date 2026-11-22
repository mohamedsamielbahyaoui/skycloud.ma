import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, Banknote, Check, MapPin, Phone, Truck } from "lucide-react";
import { getDb } from "@/lib/db";
import { getOrder, STATUS_LABELS } from "@/lib/orders";
import { getStore } from "@/lib/store";
import { formatDate, formatPrice, telLink, whatsappUrl } from "@/lib/format";
import { Price } from "@/components/Price";
import { WhatsAppIcon } from "@/components/Icon";


export const metadata: Metadata = { title: "Commande enregistrée", robots: { index: false }, alternates: { canonical: null } };

export default async function ConfirmationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{16,40}$/.test(token)) notFound();
  const [order, store] = await Promise.all([getOrder((await getDb()).query, "token", token), getStore()]);
  if (!order) notFound();

  const recap = [`Commande ${order.number}`, ...order.items.map((i) => `• ${i.qty} × ${i.name}`), `Total : ${formatPrice(order.total)}`, `${order.customerName} — ${order.phone}`, `${order.address}, ${order.city}`].join("\n");

  const pickup = order.address === "Retrait en magasin" && !order.city;
  const tel = `\u2066${order.phone}\u2069`; // isole le numéro pour l'affichage de droite à gauche
  const steps = [
    { icon: Phone, title: t("Appel de confirmation"), text: t("Nous vous appelons au {phone} pour valider la commande.", { phone: tel }) },
    pickup
      ? { icon: Truck, title: t("Retrait en magasin"), text: `${store.identity.name}${store.contact.address ? `, ${store.contact.address}` : ""}.` }
      : { icon: Truck, title: t("Livraison"), text: t("À l'adresse indiquée ({zone}).", { zone: t(order.zoneName) }) },
    { icon: Banknote, title: pickup ? t("Paiement au retrait") : t("Paiement à la réception"), text: pickup ? t("{price} en espèces, au magasin.", { price: formatPrice(order.total) }) : t("{price} en espèces, au livreur.", { price: formatPrice(order.total) }) },
  ];

  return (
    <div className="pb-2">
      <div className="container-x max-w-[720px] pt-6 md:pt-10">
        <div className="rounded-card bg-white shadow-soft p-5 text-center md:p-8">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-success text-white">
            <Check className="size-7" strokeWidth={3} />
          </span>
          <h1 className="mt-4 text-[22px] font-bold leading-tight tracking-[-0.01em] md:text-[28px]">{order.status === "nouvelle" ? t("Merci, votre commande est enregistrée") : `Commande ${order.number}`}</h1>
          <p className="mt-2 text-[14.5px] text-muted">
            Numéro de commande <strong className="tabular rounded bg-surface px-2 py-1 text-ink">{order.number}</strong>
          </p>
          <p className="mt-1.5 text-[13px] text-muted">{formatDate(order.createdAt)}</p>

          {order.status !== "nouvelle" && <p className={`mx-auto mt-4 w-fit rounded-full px-4 py-1.5 text-[13.5px] font-semibold ${order.status === "annulee" ? "bg-red-50 text-danger" : "bg-emerald-50 text-success"}`}>{STATUS_LABELS[order.status]}</p>}
        </div>

        {order.isDemo ? (
          <p className="mt-4 flex items-start gap-2.5 rounded-card bg-highlight-soft p-4 text-sm font-medium" role="note">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {t("Commande fictive (site de démonstration) : elle ne sera ni préparée, ni livrée, et aucun message n'a été envoyé.")}
          </p>
        ) : (
          <div className="mt-4 rounded-card bg-white shadow-soft p-5 md:p-6">
            <h2 className="text-[17px] font-bold">{t("Et maintenant ?")}</h2>
            <ol className="mt-4 grid gap-4 sm:grid-cols-3">
              {steps.map((st, i) => (
                <li key={st.title} className="flex gap-3 sm:flex-col sm:gap-2">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                    <st.icon className="size-[18px]" />
                  </span>
                  <span>
                    <span className="block text-[14px] font-bold">
                      {i + 1}. {st.title}
                    </span>
                    <span className="text-[13.5px] leading-snug text-muted">{st.text}</span>
                  </span>
                </li>
              ))}
            </ol>
            {store.contact.whatsapp && (
              <a href={whatsappUrl(store.contact.whatsapp, `Bonjour, je viens de passer cette commande :\n${recap}`)} target="_blank" rel="noopener" className="btn mt-5 w-full bg-[#0D7A3E] text-white hover:bg-[#0A6534] sm:w-auto">
                <WhatsAppIcon className="size-5" /> {t("Envoyer le récapitulatif sur WhatsApp")}
              </a>
            )}
          </div>
        )}

        <div className="mt-4 overflow-hidden rounded-card bg-white shadow-soft">
          <h2 className="px-5 pt-5 text-[17px] font-bold md:px-6">{t("Récapitulatif")}</h2>
          <ul className="mt-2 divide-y divide-line px-5 md:px-6">
            {order.items.map((it) => (
              <li key={it.slug} className="flex items-center gap-3.5 py-3.5">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-btn bg-surface">{it.image && <Image src={it.image} alt="" fill sizes="56px" className="object-contain p-1" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[14px] font-medium leading-snug">{it.name}</span>
                  <span className="tabular text-[12.5px] text-muted">
                    {it.qty} × {formatPrice(it.unitPrice)}
                  </span>
                </span>
                <span className="tabular text-[14px] font-semibold">{formatPrice(it.unitPrice * it.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-line px-5 py-4 text-[14.5px] md:px-6">
            <div className="flex justify-between">
              <dt className="text-ink/70">{t("Sous-total")}</dt>
              <dd className="tabular font-semibold">{formatPrice(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink/70">{pickup ? t("Retrait en magasin") : `${t("Livraison")} (${t(order.zoneName)})`}</dt>
              <dd className="tabular font-semibold">{order.shipping === 0 ? (pickup ? t("Gratuit") : t("Offerte")) : formatPrice(order.shipping)}</dd>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>
                  {t("Code")} {order.promoCode}
                </dt>
                <dd className="tabular font-semibold">−{formatPrice(order.discount)}</dd>
              </div>
            )}
            <div className="!mt-3.5 flex items-center justify-between rounded-btn bg-accent-soft px-4 py-3.5">
              <dt className="text-[15px] font-bold">{pickup ? t("Total à payer au retrait") : t("Total à payer à la livraison")}</dt>
              <dd>
                <Price value={order.total} size="lg" className="text-accent-ink" />
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 grid gap-4 rounded-card bg-white shadow-soft p-5 text-[14.5px] sm:grid-cols-2 md:p-6">
          <div>
            <p className="flex items-center gap-2 font-bold">
              <MapPin className="size-4 text-accent" /> {pickup ? t("Retrait") : t("Adresse de livraison")}
            </p>
            <p className="mt-1.5 leading-relaxed text-ink/75">
              {order.customerName}
              <br />
              {order.address}
              <br />
              {order.city}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-2 font-bold">
              <Phone className="size-4 text-accent" /> {t("Contact")}
            </p>
            <p className="tabular mt-1.5 text-ink/75" dir="ltr">{order.phone}</p>
            {order.note && <p className="mt-1.5 text-ink/75">Remarque : {order.note}</p>}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link href="/boutique" className="btn btn-dark">
            {t("Continuer mes achats")}
          </Link>
          {store.contact.phone && (
            <a href={telLink(store.contact.phone)} className="btn btn-outline">
              <Phone className="size-[18px]" /> <span dir="ltr">{store.contact.phone}</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
