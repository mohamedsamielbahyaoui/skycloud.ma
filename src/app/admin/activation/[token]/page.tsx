import type { Metadata } from "next";
import Link from "@/components/PlainLink";
import { readInvite } from "@/app/admin/invite-actions";
import { ROLE_HELP, ROLE_LABELS, type AdminRole } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { Logo } from "@/components/Logo";
import { ActivationForm } from "@/components/admin/InviteForms";

export const metadata: Metadata = { title: "Activer mon accès", robots: { index: false, follow: false } };

export default async function ActivationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [store, invite] = await Promise.all([getStore(), readInvite(token)]);
  return (
    <main className="grid min-h-screen place-items-center bg-surface p-4">
      <div className="w-full max-w-[420px] animate-fade-up">
        <div className="mb-7 flex justify-center">
          <Logo name={store.identity.name} src={store.identity.logoLight} className="h-14" />
        </div>
        <div className="rounded-[22px] bg-white p-7 shadow-pop">
          {invite ? (
            <>
              <h1 className="text-xl font-extrabold">Bienvenue dans l&apos;équipe</h1>
              <p className="mt-1 text-sm text-muted">
                Accès <strong className="text-ink">{ROLE_LABELS[invite.role as AdminRole] ?? invite.role}</strong> pour <strong className="text-ink">{invite.email}</strong>. {ROLE_HELP[invite.role as AdminRole]}
              </p>
              <ActivationForm token={token} />
            </>
          ) : (
            <>
              <h1 className="text-xl font-extrabold">Lien expiré</h1>
              <p className="mt-2 text-sm text-muted">Ce lien d&apos;activation a déjà été utilisé ou a expiré (48 h). Demandez une nouvelle invitation au responsable de la boutique.</p>
              <Link href="/admin/login" className="mt-5 inline-flex h-11 items-center rounded-btn bg-ink px-5 text-sm font-bold text-white">
                Aller à la connexion
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
