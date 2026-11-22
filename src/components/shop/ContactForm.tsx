"use client";

import { useActionState } from "react";
import { Check, Loader2, Send } from "lucide-react";
import { sendMessage } from "@/app/actions/contact";
import { useT } from "@/lib/i18n-client";

export function ContactForm() {
  const t = useT();
  const [state, action, pending] = useActionState(sendMessage, undefined);
  if (state?.ok)
    return (
      <p className="flex items-start gap-2.5 rounded-card bg-emerald-50 p-5 text-[15px] font-semibold text-success" role="status">
        <Check className="mt-0.5 size-5 shrink-0" /> {t(state.ok)}
      </p>
    );
  const err = (k: string) => state?.fields?.[k] && <p className="mt-1 text-xs font-medium text-danger">{t(state.fields[k])}</p>;
  const lab = "mb-1.5 block text-[13.5px] font-semibold";
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2" noValidate>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div>
        <label htmlFor="c-name" className={lab}>
          {t("Nom et prénom")}
        </label>
        <input id="c-name" name="name" required autoComplete="name" className="field" aria-invalid={!!state?.fields?.name} />
        {err("name")}
      </div>
      <div>
        <label htmlFor="c-phone" className={lab}>
          {t("Téléphone")}
        </label>
        <input id="c-phone" name="phone" inputMode="tel" autoComplete="tel" dir="ltr" className="field" aria-invalid={!!state?.fields?.phone} />
        {err("phone")}
      </div>
      <div>
        <label htmlFor="c-email" className={lab}>
          {t("E-mail")} <span className="font-normal text-muted">({t("facultatif")})</span>
        </label>
        <input id="c-email" name="email" type="email" autoComplete="email" dir="ltr" className="field" aria-invalid={!!state?.fields?.email} />
        {err("email")}
      </div>
      <div>
        <label htmlFor="c-subject" className={lab}>
          {t("Sujet")}
        </label>
        <input id="c-subject" name="subject" maxLength={120} placeholder={t("Ex. Disponibilité d'un produit, compatibilité, garantie…")} className="field" />
      </div>
      <div className="md:col-span-2">
        <label htmlFor="c-body" className={lab}>
          {t("Votre message")}
        </label>
        <textarea id="c-body" name="body" rows={5} required maxLength={3000} className="field" aria-invalid={!!state?.fields?.body} />
        {err("body")}
      </div>
      {state?.error && !state.fields && <p className="text-sm font-medium text-danger md:col-span-2">{t(state.error)}</p>}
      <button disabled={pending} className="btn btn-primary w-fit md:col-span-2">
        {pending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-[18px]" />} {t("Envoyer le message")}
      </button>
    </form>
  );
}
