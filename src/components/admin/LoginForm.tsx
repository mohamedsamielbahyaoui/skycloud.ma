"use client";

import { useActionState } from "react";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { loginAction } from "@/app/admin/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const error = state?.error && (
    <p className="flex items-start gap-2 rounded-btn bg-red-50 p-3 text-[13px] font-medium text-danger" role="alert">
      <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
    </p>
  );
  if (state?.twoFactor)
    return (
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="step" value="code" />
        <div className="flex items-start gap-3 rounded-btn bg-accent-soft p-3.5 text-[13px]">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-accent" />
          <span>Double authentification : ouvrez votre application (Google Authenticator, Microsoft Authenticator…) et saisissez le code affiché.</span>
        </div>
        <div>
          <label htmlFor="code" className="mb-1.5 block text-[13px] font-semibold">
            Code à 6 chiffres
          </label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus className="field tabular text-center text-xl font-bold tracking-[0.35em]" />
        </div>
        {error}
        <button type="submit" disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-ink text-sm font-bold text-white transition hover:bg-accent disabled:opacity-70">
          {pending && <Loader2 className="size-4 animate-spin" />} Valider
        </button>
      </form>
    );
  return (
    <form action={action} className="mt-6 space-y-4">
      <div>
        <label htmlFor="email" className="mb-1.5 block text-[13px] font-semibold">
          Adresse e-mail
        </label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={state?.email} className="field" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-[13px] font-semibold">
          Mot de passe
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
      </div>
      {error}
      <button type="submit" disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-ink text-sm font-bold text-white transition hover:bg-accent disabled:opacity-70">
        {pending && <Loader2 className="size-4 animate-spin" />} Se connecter
      </button>
    </form>
  );
}
