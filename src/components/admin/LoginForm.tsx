"use client";

import { useActionState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { loginAction } from "@/app/admin/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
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
      {state?.error && (
        <p className="flex items-start gap-2 rounded-btn bg-red-50 p-3 text-[13px] font-medium text-danger" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-ink text-sm font-bold text-white transition hover:bg-accent disabled:opacity-70">
        {pending && <Loader2 className="size-4 animate-spin" />} Se connecter
      </button>
    </form>
  );
}
