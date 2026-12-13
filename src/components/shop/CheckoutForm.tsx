"use client";

import { useT } from "@/lib/i18n-client";
import Image from "next/image";
import Link from "@/components/PlainLink";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  AlertCircle,
  Banknote,
  Check,
  ChevronDown,
  Loader2,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  UserRound,
} from "lucide-react";
import { checkPromo, placeOrder } from "@/app/actions/checkout";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { shippingFee } from "@/lib/shipping";
import { useStore } from "../StoreProvider";
import { Price } from "../Price";
import { RemovedNotice, useCartSync } from "./CartPage";
import { rememberSessionOrder } from "@/lib/session-orders";

const SAVED_KEY = "checkout:v1";
type Saved = {
  name?: string;
  phone?: string;
  email?: string;
  city?: string;
  address?: string;
  zoneId?: string;
};
const newRequestId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}-req`;

function Card({
  icon: Icon,
  title,
  aside,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card bg-white shadow-soft p-4 md:p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
          <Icon className="size-[18px]" />
        </span>
        <h2 className="flex-1 text-[17px] font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  name,
  error,
  optional,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 flex items-baseline justify-between text-[13.5px] font-semibold"
      >
        {label}
        {optional && (
          <span className="text-xs font-normal text-muted">{t("Facultatif")}</span>
        )}
      </label>
      {children}
      {error && (
        <p
          id={`${name}-err`}
          className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-danger"
        >
          <AlertCircle className="size-3.5 shrink-0" /> {t(error)}
        </p>
      )}
    </div>
  );
}

/** Commande sur un seul écran : coordonnées et livraison à gauche, récapitulatif et confirmation à droite. */
export function CheckoutForm({ account }: { account: Saved | null }) {
  const t = useT();
  const { ready, lines, subtotal, count, clear } = useCart();
  const {
    shippingZones,
    cashOnDelivery,
    storePickup,
    address: storeAddress,
    name: storeName,
    ordersOpen,
    closedMessage,
  } = useStore();
  const { removed } = useCartSync();
  const [zoneId, setZoneId] = useState(
    shippingZones.length === 1 ? shippingZones[0].id : "",
  );
  const [mode, setMode] = useState<"livraison" | "retrait">(
    cashOnDelivery || !storePickup ? "livraison" : "retrait",
  );
  const [cgv, setCgv] = useState(false);
  const [saved, setSaved] = useState<Saved>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [open, setOpen] = useState(false); // récapitulatif déplié (mobile)
  const formRef = useRef<HTMLFormElement>(null);
  const requestId = useRef("");

  // Coordonnées de la dernière commande passée sur cet appareil
  useEffect(() => {
    requestId.current = newRequestId();
    try {
      const local = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "{}") as Saved;
      // Client connecté : ses informations de compte passent avant celles gardées sur l'appareil
      const s: Saved = account ? { ...local, name: account.name, phone: account.phone, email: account.email || local.email, city: account.city || local.city, address: account.address || local.address } : local;
      setSaved(s);
      if (s.zoneId && shippingZones.some((z) => z.id === s.zoneId))
        setZoneId(s.zoneId);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickup = mode === "retrait";
  const zone = pickup ? undefined : shippingZones.find((z) => z.id === zoneId);
  const shipping = pickup ? 0 : zone ? shippingFee(zone, subtotal) : null;
  // Code de réduction : aperçu calculé par le serveur, revérifié à la validation
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; discount: number; label: string } | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const cartKey = lines.map((l) => `${l.slug}:${l.qty}`).join(",");
  async function applyPromo(code: string, silent = false) {
    if (!code.trim()) return;
    setPromoBusy(true);
    try {
      const r = await checkPromo({ code, items: lines.map((l) => ({ slug: l.slug, qty: l.qty })), zoneId: pickup ? "" : zoneId, mode });
      if (r.ok) {
        setPromo({ code: r.code, discount: r.discount, label: r.label });
        setPromoMsg(null);
      } else {
        setPromo(null);
        if (!silent || promo) setPromoMsg(r.error);
      }
    } catch {
      setPromoMsg("Vérification impossible. Réessayez.");
    } finally {
      setPromoBusy(false);
    }
  }
  // Le panier ou la zone change : la réduction est recalculée
  useEffect(() => {
    if (promo) applyPromo(promo.code, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, zoneId, mode]);
  const discount = promo ? Math.min(promo.discount, subtotal + (shipping ?? 0)) : 0;
  const total = subtotal + (shipping ?? 0) - discount;
  const busy = pending || done;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? "");
    setError(null);
    setErrors({});
    start(async () => {
      let res: Awaited<ReturnType<typeof placeOrder>>;
      try {
        res = await placeOrder({
          name: v("name"),
          phone: v("phone"),
          email: v("email"),
          city: v("city"),
          address: v("address"),
          note: v("note"),
          website: v("website"),
          zoneId: pickup ? "" : zoneId,
          mode,
          acceptCgv: cgv,
          requestId: requestId.current,
          items: lines.map((l) => ({ slug: l.slug, qty: l.qty })),
          promoCode: promo?.code,
        });
      } catch {
        // Réseau coupé : rien n'est perdu, le même envoi peut être relancé sans créer de doublon
        setError(
          "Connexion impossible. Vérifiez votre réseau puis réessayez : vos informations sont conservées.",
        );
        return;
      }
      if (res.ok) {
        setDone(true);
        rememberSessionOrder(res.token); // suivi pendant la visite, même sans compte
        try {
          localStorage.setItem(
            SAVED_KEY,
            JSON.stringify({
              name: v("name"),
              phone: v("phone"),
              email: v("email"),
              city: v("city"),
              address: v("address"),
              zoneId,
            } satisfies Saved),
          );
        } catch {}
        window.location.assign(`/commande/confirmation/${res.token}`);
        setTimeout(clear, 800);
        return;
      }
      setError(res.error);
      setErrors(res.fields ?? {});
      const first = Object.keys(res.fields ?? {})[0];
      const el = first
        ? formRef.current?.querySelector<HTMLElement>(
            `[name="${first === "zoneId" ? "zone" : first === "acceptCgv" ? "cgv" : first}"]`,
          )
        : null;
      (
        el ?? formRef.current?.querySelector<HTMLElement>("[role=alert]")
      )?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    });
  }

  if (!ready) return <div className="skeleton mt-5 h-96 rounded-card" />;
  if (!lines.length && !done)
    return (
      <div className="mt-5">
        <RemovedNotice names={removed} />
        <div className="rounded-card bg-white shadow-soft px-6 py-14 text-center">
          <ShoppingBag
            className="mx-auto size-10 text-muted"
            strokeWidth={1.5}
          />
          <h2 className="mt-4 text-xl font-bold">{t("Votre panier est vide")}</h2>
          <p className="mt-1.5 text-sm text-muted">
            {t("Ajoutez un produit avant de passer commande.")}
          </p>
          <Link href="/boutique" className="btn btn-primary mt-6">
            {t("Voir le catalogue")}
          </Link>
        </div>
      </div>
    );

  const input = (name: keyof Saved | "note") => ({
    id: name,
    name,
    className: "field",
    defaultValue: name === "note" ? undefined : saved[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-err` : undefined,
  });

  const totals = (
    <>
      <dl className="space-y-2 text-[14.5px]">
        <div className="flex justify-between">
          <dt className="text-ink/70">{t("Sous-total")}</dt>
          <dd className="tabular font-semibold">{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink/70">
            {pickup
              ? t("Retrait en magasin")
              : `Livraison${zone ? ` (${zone.name})` : ""}`}
          </dt>
          <dd
            className={`tabular text-end font-semibold ${shipping === null ? "font-normal text-muted" : shipping === 0 ? "text-success" : ""}`}
          >
            {shipping === null
              ? t("Selon la zone")
              : shipping === 0
                ? pickup
                  ? t("Gratuit")
                  : t("Offerte")
                : formatPrice(shipping)}
          </dd>
        </div>
        {promo && (
          <div className="flex justify-between gap-3 text-success">
            <dt className="flex items-center gap-2">
              {t("Code")} <span className="tabular rounded bg-emerald-50 px-1.5 py-px text-[12.5px] font-bold">{promo.code}</span>
              <button type="button" onClick={() => (setPromo(null), setPromoInput(""))} className="text-[12px] font-semibold text-muted underline underline-offset-2 hover:text-ink">
                {t("Retirer")}
              </button>
            </dt>
            <dd className="tabular font-semibold">−{formatPrice(discount)}</dd>
          </div>
        )}
      </dl>
      {!promo && (
        <div className="mt-3">
          <div className="flex gap-2">
            <input
              value={promoInput}
              onChange={(e) => (setPromoInput(e.target.value.toUpperCase()), setPromoMsg(null))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyPromo(promoInput);
                }
              }}
              placeholder={t("Code de réduction")}
              aria-label={t("Code de réduction")}
              autoComplete="off"
              className="field !h-10 min-w-0 flex-1 text-sm uppercase"
            />
            <button type="button" onClick={() => applyPromo(promoInput)} disabled={promoBusy || !promoInput.trim()} className="h-10 shrink-0 rounded-btn bg-ink px-4 text-[13px] font-semibold text-white transition hover:bg-accent disabled:opacity-40">
              {t("Appliquer")}
            </button>
          </div>
          {promoMsg && <p className="mt-1.5 text-[12.5px] font-medium text-danger">{promoMsg}</p>}
        </div>
      )}
      <div className="mt-3.5 flex items-center justify-between rounded-btn bg-accent-soft px-4 py-3.5">
        <span className="text-[15px] font-bold">{t("Total à payer")}</span>
        <Price value={total} size="lg" className="text-accent-ink" />
      </div>
    </>
  );

  const confirm = (
    <button
      type="submit"
      disabled={!ordersOpen || busy}
      aria-busy={busy}
      className="btn btn-primary h-[52px] w-full min-w-0 flex-1 text-base font-bold max-lg:h-12 max-lg:text-[15px]"
    >
      {busy ? (
        <Loader2 className="size-5 animate-spin" />
      ) : (
        <Check className="size-5" strokeWidth={2.5} />
      )}
      {busy ? t("Enregistrement…") : t("Confirmer ma commande")}
    </button>
  );

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="mt-5 grid gap-4 max-lg:pb-20 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-7"
    >
      {!ordersOpen && (
        <p className="rounded-card bg-highlight-soft p-4 text-sm font-semibold lg:col-span-2" role="alert">
          {closedMessage}
        </p>
      )}
      <div className="space-y-4">
        <RemovedNotice names={removed} />

        {/* Mobile : récapitulatif repliable en tête de page */}
        <section className="rounded-card bg-white shadow-soft lg:hidden">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="flex w-full items-center gap-3 p-4 text-start"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <ShoppingBag className="size-[18px]" />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-bold">
                {t("Votre commande")}
              </span>
              <span className="block text-[12.5px] text-muted">
                {t("{n} article(s)", { n: count })} · {open ? t("masquer") : t("voir le détail")}
              </span>
            </span>
            <span className="tabular text-[15px] font-bold">
              {formatPrice(total)}
            </span>
            <ChevronDown
              className={`size-5 text-muted transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>
          {open && (
            <div className="border-t border-line p-4">
              <Lines lines={lines} />
              <div className="mt-4 border-t border-line pt-4">{totals}</div>
            </div>
          )}
        </section>

        <Card
          icon={UserRound}
          title={t("Vos coordonnées")}
          aside={
            !account && (
              <Link href="/compte?suite=commande" className="text-[13px] font-semibold text-accent-ink hover:underline">
                {t("Déjà client ?")}
              </Link>
            )
          }
        >
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label={t("Nom et prénom")} name="name" error={errors.name}>
              <input
                {...input("name")}
                autoComplete="name"
                autoCapitalize="words"
                required
              />
            </Field>
            <Field label={t("Téléphone")} name="phone" error={errors.phone}>
              <input
                {...input("phone")}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="06 12 34 56 78"
                required
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("E-mail (facultatif)")} name="email" error={errors.email}>
                <input
                  {...input("email")}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  dir="ltr"
                  placeholder="nom@gmail.com"
                />
              </Field>
            </div>
          </div>
          <p className="mt-2.5 text-[12.5px] text-muted">
            Nous vous appelons à ce numéro pour confirmer la commande avant
            l&apos;expédition. Avec votre e-mail, vous recevez aussi le
            récapitulatif de la commande.
          </p>
        </Card>

        <Card
          icon={pickup ? Store : MapPin}
          title={
            storePickup ? t("Réception de la commande") : t("Adresse de livraison")
          }
        >
          {storePickup && cashOnDelivery && (
            <div
              role="radiogroup"
              aria-label={t("Mode de réception")}
              className="mb-4 grid grid-cols-2 gap-2"
            >
              {(
                [
                  ["livraison", t("Livraison à domicile"), Truck],
                  ["retrait", t("Retrait en magasin"), Store],
                ] as const
              ).map(([k, label, Icon]) => (
                <label
                  key={k}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-btn border px-3 py-3 text-[14px] font-semibold leading-tight transition-colors ${mode === k ? "border-accent bg-accent-soft" : "border-line hover:border-ink/30"}`}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={k}
                    checked={mode === k}
                    onChange={() => setMode(k)}
                    className="sr-only"
                  />
                  <Icon
                    className={`size-5 shrink-0 ${mode === k ? "text-accent" : "text-muted"}`}
                  />
                  {label}
                </label>
              ))}
            </div>
          )}
          {pickup ? (
            <p className="rounded-btn bg-surface px-4 py-3 text-[14px] leading-relaxed">
              <span className="font-semibold">{storeName}</span>
              {storeAddress && (
                <span className="block text-ink/75">{storeAddress}</span>
              )}
              <span className="block text-muted">
                {t("Gratuit. Nous vous appelons dès que la commande est prête.")}
              </span>
            </p>
          ) : (
            <>
              <fieldset>
                <legend className="mb-1.5 text-[13.5px] font-semibold">
                  {t("Zone de livraison")}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {shippingZones.map((z) => {
                    const fee = shippingFee(z, subtotal);
                    const on = z.id === zoneId;
                    return (
                      <label
                        key={z.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-btn border px-3.5 py-3 transition-colors ${on ? "border-accent bg-accent-soft" : errors.zoneId ? "border-danger" : "border-line hover:border-ink/30"}`}
                      >
                        <input
                          type="radio"
                          name="zone"
                          value={z.id}
                          checked={on}
                          onChange={() => setZoneId(z.id)}
                          className="size-[18px] shrink-0 accent-[var(--accent)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-semibold leading-tight">
                            {z.name}
                          </span>
                          {z.delay && (
                            <span className="block text-xs text-muted">
                              {z.delay}
                            </span>
                          )}
                        </span>
                        <span
                          className={`tabular text-[14px] font-bold ${fee === 0 ? "text-success" : ""}`}
                        >
                          {fee === 0 ? t("Offerte") : formatPrice(fee)}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {errors.zoneId && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-danger">
                    <AlertCircle className="size-3.5" /> {t(errors.zoneId)}
                  </p>
                )}
              </fieldset>
              <div className="mt-3.5 grid gap-3.5 sm:grid-cols-[1fr_1.6fr]">
                <Field label={t("Ville")} name="city" error={errors.city}>
                  <input
                    {...input("city")}
                    autoComplete="address-level2"
                    required
                  />
                </Field>
                <Field
                  label={t("Adresse complète")}
                  name="address"
                  error={errors.address}
                >
                  <input
                    {...input("address")}
                    autoComplete="street-address"
                    placeholder={t("Quartier, rue, numéro, étage")}
                    required
                  />
                </Field>
              </div>
            </>
          )}
          <div className="mt-3.5">
            <Field
              label={pickup ? t("Remarque") : t("Remarque pour la livraison")}
              name="note"
              error={errors.note}
              optional
            >
              <input
                {...input("note")}
                maxLength={300}
                placeholder={t("Horaire souhaité, point de repère…")}
              />
            </Field>
          </div>
          {/* Champ piège anti-robots : invisible pour les visiteurs */}
          <div className="absolute -start-[9999px]" aria-hidden>
            <label>
              Ne pas remplir{" "}
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
        </Card>

        {(cashOnDelivery || pickup) && (
          <div className="flex items-center gap-3 rounded-card bg-white shadow-soft p-4 md:px-6">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <Banknote className="size-[18px]" />
            </span>
            <p className="flex-1 text-[14px] leading-snug">
              <span className="block font-bold">
                {pickup ? t("Paiement au retrait") : t("Paiement à la livraison")}
              </span>
              <span className="text-muted">
                {pickup
                  ? t("En espèces, au magasin. Rien à payer maintenant.")
                  : t("En espèces, à la réception du colis. Rien à payer maintenant.")}
              </span>
            </p>
            <Check className="size-5 shrink-0 text-success" strokeWidth={2.5} />
          </div>
        )}
      </div>

      <aside className="lg:sticky lg:top-[150px]">
        <div className="rounded-card bg-white shadow-soft p-4 md:p-6">
          <div className="max-lg:hidden">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                <ShoppingBag className="size-[18px]" />
              </span>
              <h2 className="flex-1 text-[17px] font-bold">{t("Votre commande")}</h2>
              <Link
                href="/panier"
                className="text-[13px] font-semibold text-accent-ink hover:underline"
              >
                {t("Modifier")}
              </Link>
            </div>
            <Lines lines={lines} />
            <div className="mt-4 border-t border-line pt-4">{totals}</div>
          </div>
          <div className="lg:hidden">{totals}</div>

          {error && (
            <p
              className="mt-4 flex items-start gap-2 rounded-btn bg-red-50 p-3 text-[13.5px] font-medium text-danger"
              role="alert"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {t(error)}
            </p>
          )}
          <label
            className={`mt-4 flex cursor-pointer items-start gap-2.5 rounded-btn text-[13.5px] leading-snug ${errors.acceptCgv ? "text-danger" : "text-ink/80"}`}
          >
            <input
              type="checkbox"
              name="cgv"
              checked={cgv}
              onChange={(e) => setCgv(e.target.checked)}
              aria-invalid={!!errors.acceptCgv}
              className="mt-0.5 size-[18px] shrink-0 accent-[var(--accent)]"
            />
            <span>
              J&apos;accepte les{" "}
              <Link
                href="/cgv"
                target="_blank"
                className="font-semibold text-accent-ink underline underline-offset-2"
              >
                {t("conditions générales de vente")}
              </Link>
              .
              {errors.acceptCgv && (
                <span className="mt-0.5 block text-[12.5px] font-medium">
                  {errors.acceptCgv}
                </span>
              )}
            </span>
          </label>
          {/* Mobile : le bouton reste accessible en bas de l'écran */}
          <div className="mt-4 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:mt-0 max-lg:flex max-lg:items-center max-lg:gap-3 max-lg:border-t max-lg:border-line max-lg:bg-white max-lg:px-4 max-lg:pb-[calc(10px+env(safe-area-inset-bottom))] max-lg:pt-2.5 max-lg:shadow-[0_-6px_20px_-12px_rgb(20_25_26/0.25)]">
            <p className="shrink-0 leading-tight lg:hidden">
              <span className="block text-[11.5px] text-muted">{t("Total")}</span>
              <span className="tabular text-[17px] font-bold">
                {formatPrice(total)}
              </span>
            </p>
            {confirm}
          </div>
        </div>
        <ul className="mt-3 grid gap-2 px-1 text-[12.5px] text-ink/70">
          <li className="flex items-center gap-2">
            <ShieldCheck className="size-4 shrink-0 text-success" /> {t("Sans compte")}
            : vos coordonnées servent uniquement à la livraison.
          </li>
          <li className="flex items-center gap-2">
            <Truck className="size-4 shrink-0 text-success" /> {t("Commande")}
            confirmée par téléphone avant l&apos;expédition.
          </li>
        </ul>
      </aside>
    </form>
  );
}

function Lines({
  lines,
}: {
  lines: {
    slug: string;
    name: string;
    image: string | null;
    price: number;
    qty: number;
  }[];
}) {
  return (
    <ul className="max-h-[300px] space-y-3 overflow-y-auto">
      {lines.map((l) => (
        <li key={l.slug} className="flex items-center gap-3">
          <span className="relative size-14 shrink-0 overflow-hidden rounded-btn bg-surface">
            {l.image && (
              <Image
                src={l.image}
                alt=""
                fill
                sizes="56px"
                className="object-contain p-1"
              />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[13.5px] font-medium leading-snug">
              {l.name}
            </span>
            <span className="tabular text-[12.5px] text-muted">
              {l.qty} × {formatPrice(l.price)}
            </span>
          </span>
          <span className="tabular text-[14px] font-semibold">
            {formatPrice(l.price * l.qty)}
          </span>
        </li>
      ))}
    </ul>
  );
}
