"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Copy, Link2, Loader2 } from "lucide-react";
import { activateInvite, createInvite, revokeInvite } from "@/app/admin/invite-actions";

const ROLES = [
  ["gestionnaire", "Gestionnaire", "Commandes, produits, stock, promotions, clients et statistiques."],
  ["employe", "Employé", "Commandes et stock uniquement."],
  ["admin", "Administrateur", "Tout, y compris les paramètres, les accès et le journal."],
] as const;

export function InviteForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [role, setRole] = useState<string>("gestionnaire");
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const email = String(new FormData(e.currentTarget).get("email") ?? "");
        setError(null);
        setLink(null);
        start(async () => {
          const r = await createInvite({ email, role }, window.location.origin);
          if (r.ok) {
            setLink(r.link ?? null);
            router.refresh();
          } else setError(r.error);
        });
      }}
      className="space-y-4"
    >
      <div>
        <label htmlFor="inv-email" className="mb-1.5 block text-[13px] font-semibold">
          Adresse e-mail de la personne
        </label>
        <input id="inv-email" name="email" type="email" required className="field" autoComplete="off" placeholder="prenom@exemple.com" />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold">Rôle</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ROLES.map(([v, label, help]) => (
            <label key={v} className={`cursor-pointer rounded-btn p-3 ring-1 transition ${role === v ? "bg-accent-soft ring-2 ring-accent" : "ring-line hover:ring-ink/40"}`}>
              <input type="radio" name="role" value={v} checked={role === v} onChange={() => setRole(v)} className="sr-only" />
              <span className="block text-sm font-bold">{label}</span>
              <span className="mt-0.5 block text-xs text-muted">{help}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-btn bg-ink px-5 text-sm font-bold text-white transition hover:bg-accent disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />} Créer le lien d&apos;invitation
      </button>
      {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
      {link && (
        <div className="rounded-btn bg-emerald-50 p-4">
          <p className="text-sm font-bold text-success">Lien d&apos;activation créé</p>
          <p className="mt-1 text-xs text-ink/70">Transmettez ce lien à la personne (WhatsApp, e-mail). Il est valable 48 h et ne sert qu&apos;une fois : elle y choisira son mot de passe.</p>
          <div className="mt-2.5 flex gap-2">
            <input readOnly value={link} className="field !h-10 min-w-0 flex-1 bg-white text-xs" aria-label="Lien d'activation" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" onClick={() => (navigator.clipboard?.writeText(link), setCopied(true), setTimeout(() => setCopied(false), 1500))} className="inline-flex h-10 items-center gap-1.5 rounded-btn bg-white px-3 text-[13px] font-semibold ring-1 ring-line">
              {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />} {copied ? "Copié" : "Copier"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

export function RevokeInviteButton({ email }: { email: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => confirm(`Annuler l'invitation de ${email} ?`) && start(async () => (await revokeInvite(email), router.refresh()))}
      className="h-8 rounded-btn px-3 text-[12.5px] font-semibold text-danger ring-1 ring-red-200 hover:bg-red-50"
    >
      Annuler
    </button>
  );
}

export function ActivationForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const a = String(fd.get("p1") ?? "");
        if (a !== String(fd.get("p2") ?? "")) return setError("Les deux mots de passe ne sont pas identiques.");
        setError(null);
        start(async () => {
          const r = await activateInvite(token, a);
          if (r.ok) router.replace("/admin");
          else setError(r.error);
        });
      }}
      className="mt-5 space-y-3.5"
    >
      <div>
        <label htmlFor="p1" className="mb-1.5 block text-[13px] font-semibold">
          Choisissez votre mot de passe
        </label>
        <input id="p1" name="p1" type="password" required minLength={10} autoComplete="new-password" className="field" />
        <p className="mt-1 text-xs text-muted">10 caractères minimum.</p>
      </div>
      <div>
        <label htmlFor="p2" className="mb-1.5 block text-[13px] font-semibold">
          Confirmez-le
        </label>
        <input id="p2" name="p2" type="password" required minLength={10} autoComplete="new-password" className="field" />
      </div>
      {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
      <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-accent text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-60">
        {pending && <Loader2 className="size-4 animate-spin" />} Activer mon accès
      </button>
    </form>
  );
}
