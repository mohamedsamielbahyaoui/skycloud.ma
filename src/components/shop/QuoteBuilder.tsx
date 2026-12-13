"use client";

import Link from "@/components/PlainLink";
import { useState, useTransition } from "react";
import { ArrowLeft, FileText, Loader2, Printer, ShoppingBag } from "lucide-react";
import { createQuote, type Quote } from "@/app/actions/quotes";
import { useCart } from "@/lib/cart";
import { formatDate, formatPrice, whatsappUrl } from "@/lib/format";
import { WhatsAppIcon } from "@/components/Icon";

export type QuoteVendor = {
  name: string;
  tagline: string;
  logo: string | null;
  address: string;
  phones: string[];
  email: string;
  legal: string;
  domain: string;
  whatsapp: string;
};
type Props = { vendor: QuoteVendor; validityDays: number; discounts: { min: number; pct: number }[] };

const FIELDS = [
  { k: "name", label: "Nom et prénom", req: true, auto: "name" },
  { k: "phone", label: "Téléphone", req: true, auto: "tel" },
  { k: "company", label: "Société", req: false, auto: "organization" },
  { k: "ice", label: "ICE de la société", req: false, auto: "off" },
  { k: "city", label: "Ville", req: false, auto: "address-level2" },
  { k: "email", label: "E-mail", req: false, auto: "email" },
] as const;

export function QuoteBuilder({ vendor, validityDays, discounts }: Props) {
  const { ready, lines } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<{ msg: string; fields?: Record<string, string> } | null>(null);
  const [pending, start] = useTransition();
  const tiers = [...discounts].sort((a, b) => a.min - b.min);
  const tierText = tiers.map((d) => `−${d.pct} % dès ${formatPrice(d.min)}`).join(" · ");

  if (!ready) return <div className="h-64" />;

  if (!quote && !lines.length)
    return (
      <div className="rounded-card bg-surface p-8 text-center">
        <ShoppingBag className="mx-auto size-10 text-accent" strokeWidth={1.5} />
        <h2 className="mt-3 text-xl font-bold">Votre panier est vide</h2>
        <p className="mx-auto mt-1 max-w-md text-muted">Ajoutez les produits qui vous intéressent au panier, puis revenez ici pour télécharger votre devis.</p>
        <Link href="/boutique" className="btn btn-primary mt-5">
          Voir le catalogue
        </Link>
      </div>
    );

  if (!quote) {
    const subtotal = lines.reduce((a, l) => a + l.qty * l.price, 0);
    const submit = (fd: FormData) =>
      start(async () => {
        const form = Object.fromEntries(FIELDS.map((f) => [f.k, String(fd.get(f.k) ?? "")]));
        const r = await createQuote(lines.map((l) => ({ slug: l.slug, qty: l.qty })), form);
        if (r.quote) {
          setQuote(r.quote);
          document.title = `Devis ${r.quote.number}`; // nom du fichier PDF
          window.scrollTo({ top: 0 });
        } else setError({ msg: r.error ?? "Une erreur est survenue.", fields: r.fields });
      });
    return (
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <form action={submit} className="grid gap-4 rounded-card bg-white p-6 shadow-soft md:grid-cols-2" noValidate>
          <h2 className="text-lg font-bold md:col-span-2">Vos coordonnées</h2>
          {FIELDS.map((f) => (
            <div key={f.k}>
              <label htmlFor={`q-${f.k}`} className="mb-1.5 block text-[13.5px] font-semibold">
                {f.label} {!f.req && <span className="font-normal text-muted">(facultatif)</span>}
              </label>
              <input id={`q-${f.k}`} name={f.k} autoComplete={f.auto} required={f.req} className="field" inputMode={f.k === "phone" ? "tel" : undefined} dir={f.k === "phone" || f.k === "email" ? "ltr" : undefined} aria-invalid={!!error?.fields?.[f.k]} />
              {error?.fields?.[f.k] && <p className="mt-1 text-xs font-medium text-danger">{error.fields[f.k]}</p>}
            </div>
          ))}
          {error && !error.fields && <p className="text-sm font-medium text-danger md:col-span-2">{error.msg}</p>}
          <button disabled={pending} className="btn btn-primary w-fit md:col-span-2">
            {pending ? <Loader2 className="size-5 animate-spin" /> : <FileText className="size-[18px]" />} Générer mon devis
          </button>
        </form>
        <aside className="h-fit rounded-card bg-surface p-6">
          <h2 className="text-lg font-bold">Votre panier</h2>
          <ul className="mt-3 divide-y divide-line text-[14px]">
            {lines.map((l) => (
              <li key={l.slug} className="flex justify-between gap-3 py-2">
                <span>
                  {l.qty} × {l.name}
                </span>
                <span className="tabular shrink-0 font-semibold">{formatPrice(l.qty * l.price)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t border-line pt-3 font-bold">
            <span>Sous-total</span> <span className="tabular">{formatPrice(subtotal)}</span>
          </p>
          {tierText && <p className="mt-3 rounded-btn bg-accent-soft px-3 py-2.5 text-[13px] font-semibold text-accent-ink">Remise grosses commandes : {tierText}</p>}
          <Link href="/panier" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
            <ArrowLeft className="size-4" /> Modifier le panier
          </Link>
        </aside>
      </div>
    );
  }

  const c = quote.client;
  const wa = whatsappUrl(vendor.whatsapp, `Bonjour, voici ma demande de devis ${quote.number} (total ${formatPrice(quote.total)}). Pouvez-vous me la confirmer ?`);
  return (
    <div>
      <style>{`@page { size: A4; margin: 12mm; }
@media print { body * { visibility: hidden !important; } #devis, #devis * { visibility: visible !important; } #devis { position: absolute; left: 0; top: 0; width: 100%; max-width: none; margin: 0; padding: 0; box-shadow: none; } }`}</style>
      <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
        <button onClick={() => window.print()} className="btn btn-primary">
          <Printer className="size-[18px]" /> Imprimer ou enregistrer en PDF
        </button>
        {vendor.whatsapp && (
          <a href={wa} target="_blank" rel="noopener" className="btn bg-[#0D7A3E] text-white hover:bg-[#0a6633]">
            <WhatsAppIcon className="size-5" /> Envoyer sur WhatsApp
          </a>
        )}
        <button onClick={() => setQuote(null)} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Modifier
        </button>
      </div>
      <p className="mb-5 rounded-btn bg-emerald-50 px-4 py-3 text-[14px] font-semibold text-success print:hidden">Votre devis {quote.number} est prêt. Le magasin l&apos;a aussi reçu et peut vous rappeler pour le confirmer.</p>

      <article id="devis" className="mx-auto w-full max-w-[210mm] rounded-card bg-white p-[10mm] text-[13px] leading-snug text-ink shadow-soft [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
        <header className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            {vendor.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vendor.logo} alt={vendor.name} className="h-16 w-auto max-w-[260px] object-contain" />
            ) : (
              <p className="text-[26px] font-extrabold tracking-[-0.02em] text-accent">{vendor.name}</p>
            )}
            {vendor.tagline && <p className="mt-1 text-[11.5px] text-muted">{vendor.tagline}</p>}
          </div>
          <div className="text-right">
            <p className="text-[26px] font-extrabold tracking-[0.02em]">DEVIS</p>
            <p className="tabular mt-1 font-mono text-[15px] font-bold">{quote.number}</p>
            <p className="mt-0.5 text-muted">{formatDate(quote.date, false)}</p>
            <p className="text-[12px] font-semibold text-accent-ink">Valable jusqu&apos;au {formatDate(quote.validUntil, false)}</p>
          </div>
        </header>
        <div className="mt-5 h-[2px] bg-accent" />

        <section className="mt-6 grid grid-cols-2 gap-5">
          <div className="rounded-xl border border-line p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Vendeur</p>
            <p className="mt-1.5 font-bold">{vendor.name}</p>
            {vendor.address && <p>{vendor.address}</p>}
            {vendor.phones.length > 0 && <p className="tabular">{vendor.phones.join(" · ")}</p>}
            {vendor.email && <p>{vendor.email}</p>}
            {vendor.legal && <p className="mt-1.5 text-[11.5px] text-muted">{vendor.legal}</p>}
          </div>
          <div className="rounded-xl border border-line p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Client</p>
            {c.company && <p className="mt-1.5 font-bold">{c.company}</p>}
            <p className={c.company ? "" : "mt-1.5 font-bold"}>{c.name}</p>
            {c.ice && <p>ICE {c.ice}</p>}
            <p className="tabular">{c.phone.replace(/(\d{2})(?=\d)/g, "$1 ")}</p>
            {c.city && <p>{c.city}</p>}
            {c.email && <p>{c.email}</p>}
          </div>
        </section>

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
            {quote.lines.map((l, i) => (
              <tr key={i} className="border-b border-line align-top">
                <td className="py-3 pr-3">
                  <p className="font-medium">{l.name}</p>
                  {l.sku && <p className="mt-0.5 break-all text-[11px] text-muted">{l.sku}</p>}
                </td>
                <td className="tabular px-3 py-3 text-center">{l.qty}</td>
                <td className="tabular whitespace-nowrap py-3 pl-4 text-right">{formatPrice(l.unit)}</td>
                <td className="tabular whitespace-nowrap py-3 pl-4 text-right font-medium">{formatPrice(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto mt-4 w-[300px] space-y-1.5">
          <p className="flex justify-between">
            <span>Sous-total</span> <span className="tabular">{formatPrice(quote.subtotal)}</span>
          </p>
          {quote.discountPct > 0 && (
            <p className="flex justify-between font-semibold text-success">
              <span>Remise grosse commande ({quote.discountPct} %)</span> <span className="tabular">−{formatPrice(quote.discount)}</span>
            </p>
          )}
          <p className="flex justify-between border-t-2 border-ink pt-2 text-[17px] font-extrabold">
            <span>Total TTC</span> <span className="tabular">{formatPrice(quote.total)}</span>
          </p>
          <p className="text-right text-[11.5px] text-muted">Hors livraison · retrait gratuit en magasin</p>
        </div>

        {tierText && (
          <p className="mt-6 rounded-xl border border-accent/25 bg-accent-soft px-4 py-3 text-[12.5px]">
            <span className="font-bold">Remises grosses commandes :</span> {tierText}.
          </p>
        )}
        <div className="mt-4 text-[12px] text-muted">
          <p className="font-semibold text-ink">Conditions</p>
          <p>
            Devis valable {validityDays} jours. Prix en dirhams, toutes taxes comprises. Prix et disponibilités confirmés à la commande. Paiement à la livraison ou au retrait en magasin.
          </p>
        </div>

        <div className="mt-12 ml-auto w-[300px] text-muted">
          <p className="border-t border-dashed border-ink/40 pt-2">Bon pour accord : date, cachet et signature du client</p>
        </div>

        <footer className="mt-10 border-t border-line pt-3 text-center text-[11px] text-muted">{[vendor.name, vendor.address, vendor.domain].filter(Boolean).join(" · ")}</footer>
      </article>
    </div>
  );
}
