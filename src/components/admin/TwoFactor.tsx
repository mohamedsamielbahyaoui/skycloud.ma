"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { confirmTotpSetup, disableTotp, resetUserTotp, startTotpSetup } from "@/app/admin/twofa-actions";

export function TwoFactorCard({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const codeInput = (
    <input value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="field tabular !w-40 text-center text-lg font-bold tracking-[0.3em]" aria-label="Code à 6 chiffres" />
  );
  if (enabled)
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-success">
          <ShieldCheck className="size-5" /> Activée : un code est demandé à chaque connexion.
        </p>
        <details>
          <summary className="cursor-pointer text-[13px] font-semibold text-danger">Désactiver la double authentification</summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {codeInput}
            <button
              type="button"
              disabled={pending || code.length !== 6}
              onClick={() => start(async () => {
                const r = await disableTotp(code);
                setMsg(r.ok ? { ok: true, text: "Double authentification désactivée." } : { ok: false, text: r.error });
                setCode("");
                router.refresh();
              })}
              className="h-11 rounded-btn px-4 text-[13px] font-semibold text-danger ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-40"
            >
              Désactiver
            </button>
          </div>
        </details>
        {msg && <p className={`text-[13px] font-medium ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      </div>
    );
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-muted">
        <ShieldOff className="size-5" /> Non activée. Recommandée pour tous les accès : même avec votre mot de passe, personne ne peut entrer sans votre téléphone.
      </p>
      {!setup ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => {
            const r = await startTotpSetup();
            if (r.ok && r.qr && r.secret) setSetup({ qr: r.qr, secret: r.secret });
          })}
          className="inline-flex h-11 items-center gap-2 rounded-btn bg-ink px-5 text-sm font-bold text-white hover:bg-accent disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />} Activer la double authentification
        </button>
      ) : (
        <div className="grid gap-5 rounded-btn bg-surface p-4 sm:grid-cols-[180px_1fr]">
          <img src={setup.qr} alt="QR code à scanner" className="size-[180px] rounded-[12px] bg-white p-2 ring-1 ring-line" />
          <ol className="space-y-3 text-[13.5px]">
            <li>
              <span className="font-bold">1.</span> Installez <strong>Google Authenticator</strong> ou <strong>Microsoft Authenticator</strong> sur votre téléphone.
            </li>
            <li>
              <span className="font-bold">2.</span> Dans l&apos;application, « Ajouter un compte » puis scannez ce QR code. Sans appareil photo, saisissez la clé :
              <span className="tabular mt-1 block select-all rounded bg-white px-2 py-1 text-[12.5px] font-bold tracking-wider ring-1 ring-line">{setup.secret}</span>
            </li>
            <li>
              <span className="font-bold">3.</span> Saisissez le code à 6 chiffres affiché :
              <span className="mt-2 flex flex-wrap items-center gap-2">
                {codeInput}
                <button
                  type="button"
                  disabled={pending || code.length !== 6}
                  onClick={() => start(async () => {
                    const r = await confirmTotpSetup(code);
                    setMsg(r.ok ? { ok: true, text: "Double authentification activée." } : { ok: false, text: r.error });
                    if (r.ok) setSetup(null);
                    setCode("");
                    router.refresh();
                  })}
                  className="inline-flex h-11 items-center gap-2 rounded-btn bg-accent px-5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-40"
                >
                  {pending && <Loader2 className="size-4 animate-spin" />} Confirmer
                </button>
              </span>
            </li>
          </ol>
        </div>
      )}
      {msg && <p className={`text-[13px] font-medium ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}

export function ResetTotpButton({ id, email }: { id: number; email: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => confirm(`Retirer la double authentification de ${email} (téléphone perdu) ? La personne pourra la réactiver ensuite.`) && start(async () => (await resetUserTotp(id), router.refresh()))}
      className="h-8 rounded-btn px-2.5 text-[12px] font-semibold ring-1 ring-line hover:ring-ink/40"
    >
      Réinitialiser la 2FA
    </button>
  );
}
