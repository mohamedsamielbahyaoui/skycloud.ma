"use client";

import { useActionState, useEffect, useState } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { loginCustomerAction, registerCustomerAction, requestDeletionAction, updateProfileAction } from "@/app/actions/account";
import { useT } from "@/lib/i18n-client";
import { lastCheckoutDetails, sessionOrderTokens } from "@/lib/session-orders";

const lab = "mb-1.5 block text-[13.5px] font-semibold";
function Alert({ state }: { state: { error?: string; ok?: string } | undefined }) {
  const t = useT();
  if (state?.error)
    return (
      <p className="flex items-start gap-2 rounded-[14px] bg-red-50 p-3 text-[13.5px] font-medium text-danger" role="alert">
        <AlertCircle className="mt-0.5 size-4 shrink-0" /> {t(state.error)}
      </p>
    );
  if (state?.ok)
    return (
      <p className="flex items-center gap-2 rounded-[14px] bg-emerald-50 p-3 text-[13.5px] font-medium text-success" role="status">
        <Check className="size-4" /> {t(state.ok)}
      </p>
    );
  return null;
}

/** Connexion et création de compte dans une même carte, avec deux onglets. */
export function AuthCard({ next, initialTab = "login" }: { next?: string; initialTab?: "login" | "register" }) {
  const t = useT();
  const [tab, setTab] = useState<"login" | "register">(initialTab);
  // Commandes passées sans compte pendant la visite (rattachées au compte) et coordonnées de la dernière commande
  const [orders, setOrders] = useState("");
  const [prefill, setPrefill] = useState<{ name?: string; phone?: string; email?: string } | null>(null);
  useEffect(() => {
    setOrders(sessionOrderTokens().join(","));
    setPrefill(lastCheckoutDetails());
  }, []);
  const [login, loginAction, loginPending] = useActionState(loginCustomerAction, undefined);
  const [reg, regAction, regPending] = useActionState(registerCustomerAction, undefined);
  return (
    <div className="mx-auto mt-6 max-w-md rounded-card bg-white p-5 shadow-pop md:p-7">
      <div role="tablist" className="grid grid-cols-2 rounded-full bg-surface p-1 text-[14px] font-semibold">
        {(["login", "register"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-10 rounded-full transition ${tab === k ? "bg-white shadow-soft" : "text-muted"}`}>
            {k === "login" ? t("Se connecter") : t("Créer un compte")}
          </button>
        ))}
      </div>
      {tab === "login" ? (
        <form action={loginAction} className="mt-5 grid gap-3.5" key={`l-${prefill ? 1 : 0}`}>
          <input type="hidden" name="next" value={next ?? ""} />
          <input type="hidden" name="orders" value={orders} />
          <div>
            <label htmlFor="l-email" className={lab}>
              {t("E-mail")}
            </label>
            <input id="l-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" required defaultValue={login?.values?.email ?? prefill?.email} placeholder="nom@gmail.com" className="field" />
          </div>
          <div>
            <label htmlFor="l-pass" className={lab}>
              {t("Mot de passe")}
            </label>
            <input id="l-pass" name="password" type="password" autoComplete="current-password" required className="field" />
          </div>
          <Alert state={login} />
          <button disabled={loginPending} className="btn btn-primary mt-1 h-[50px]">
            {loginPending && <Loader2 className="size-5 animate-spin" />} {t("Se connecter")}
          </button>
        </form>
      ) : (
        <form action={regAction} className="mt-5 grid gap-3.5" key={`r-${prefill ? 1 : 0}`}>
          <input type="hidden" name="next" value={next ?? ""} />
          <input type="hidden" name="orders" value={orders} />
          <div>
            <label htmlFor="r-name" className={lab}>
              {t("Nom et prénom")}
            </label>
            <input id="r-name" name="name" autoComplete="name" required defaultValue={reg?.values?.name ?? prefill?.name} className="field" />
          </div>
          <div>
            <label htmlFor="r-email" className={lab}>
              {t("E-mail")}
            </label>
            <input id="r-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" required defaultValue={reg?.values?.email ?? prefill?.email} placeholder="nom@gmail.com" className="field" />
            <p className="mt-1 text-[12px] text-muted">{t("Il sert à vous connecter et à recevoir la confirmation de vos commandes.")}</p>
          </div>
          <div>
            <label htmlFor="r-phone" className={lab}>
              {t("Téléphone")}
            </label>
            <input id="r-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required defaultValue={reg?.values?.phone ?? prefill?.phone} placeholder="06 12 34 56 78" className="field" />
            <p className="mt-1 text-[12px] text-muted">{t("Pour vous appeler et vous livrer.")}</p>
          </div>
          <div>
            <label htmlFor="r-pass" className={lab}>
              {t("Mot de passe (8 caractères minimum)")}
            </label>
            <input id="r-pass" name="password" type="password" autoComplete="new-password" minLength={8} required className="field" />
          </div>
          <Alert state={reg} />
          <button disabled={regPending} className="btn btn-primary mt-1 h-[50px]">
            {regPending && <Loader2 className="size-5 animate-spin" />} {t("Créer mon compte")}
          </button>
          <p className="text-center text-[12.5px] text-muted">{t("Le compte est facultatif : vous pouvez aussi commander sans vous inscrire.")}</p>
        </form>
      )}
    </div>
  );
}

export function ProfileForm({ customer }: { customer: { name: string; phone: string; email?: string; city: string; address: string; marketingOptin?: boolean } }) {
  const t = useT();
  const [state, action, pending] = useActionState(updateProfileAction, undefined);
  return (
    <form action={action} className="grid gap-3.5">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="p-name" className={lab}>
            {t("Nom et prénom")}
          </label>
          <input id="p-name" name="name" required defaultValue={customer.name} className="field" />
        </div>
        <div>
          <label htmlFor="p-phone" className={lab}>
            {t("Téléphone")}
          </label>
          <input id="p-phone" value={customer.phone} readOnly dir="ltr" className="field bg-surface text-muted" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="p-email" className={lab}>
            {t("E-mail (pour vous connecter)")}
          </label>
          <input id="p-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} dir="ltr" required defaultValue={customer.email ?? ""} placeholder="nom@gmail.com" className="field" />
        </div>
        <div>
          <label htmlFor="p-city" className={lab}>
            {t("Ville")}
          </label>
          <input id="p-city" name="city" defaultValue={customer.city} autoComplete="address-level2" className="field" />
        </div>
        <div>
          <label htmlFor="p-address" className={lab}>
            {t("Adresse complète")}
          </label>
          <input id="p-address" name="address" defaultValue={customer.address} autoComplete="street-address" className="field" />
        </div>
      </div>
      <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px]">
        <input type="checkbox" name="optin" defaultChecked={!!customer.marketingOptin} className="mt-0.5 size-4 accent-[var(--accent)]" />
        <span>{t("J'accepte de recevoir les offres et nouveautés du magasin (WhatsApp ou SMS). Modifiable à tout moment.")}</span>
      </label>
      <Alert state={state} />
      <button disabled={pending} className="btn btn-primary w-fit">
        {pending && <Loader2 className="size-5 animate-spin" />} {t("Enregistrer")}
      </button>
    </form>
  );
}

export function DeletionRequest({ pending: already }: { pending: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(requestDeletionAction, undefined);
  if (already && !state) return <p className="text-[13.5px] text-muted">{t("Votre demande de suppression est enregistrée : le magasin la traite rapidement.")}</p>;
  return (
    <details className="group">
      <summary className="cursor-pointer text-[13.5px] font-semibold text-danger">{t("Demander la suppression de mon compte")}</summary>
      <form action={action} className="mt-3 grid gap-3">
        <p className="text-[13px] text-muted">{t("Conformément à la loi 09-08, vous pouvez demander la suppression de votre compte et de vos données. Les factures et commandes nécessaires à nos obligations légales sont conservées.")}</p>
        <textarea name="reason" rows={2} maxLength={500} placeholder={t("Motif (facultatif)")} className="field text-sm" />
        <Alert state={state} />
        <button disabled={pending} className="btn w-fit text-danger ring-1 ring-red-200 hover:bg-red-50">
          {pending && <Loader2 className="size-5 animate-spin" />} {t("Envoyer la demande")}
        </button>
      </form>
    </details>
  );
}
