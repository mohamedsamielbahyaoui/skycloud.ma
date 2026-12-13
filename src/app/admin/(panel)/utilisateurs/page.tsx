import type { Metadata } from "next";
import { requireOwner, ROLE_HELP, ROLE_LABELS, type AdminRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { Card, PageHeader } from "@/components/admin/ui";
import { DeleteUserButton, NewUserForm } from "@/components/admin/TeamForms";
import { InviteForm, RevokeInviteButton } from "@/components/admin/InviteForms";
import { ResetTotpButton } from "@/components/admin/TwoFactor";

export const metadata: Metadata = { title: "Accès & équipe" };

export default async function UsersPage() {
  const me = await requireOwner();
  const db = await getDb();
  const [users, invites] = await Promise.all([
    db.query<{ id: number; email: string; role: AdminRole; created_at: Date; last_login_at: Date | null; totp_enabled: boolean }>(`SELECT id, email, role, created_at, last_login_at, totp_enabled FROM admin_users ORDER BY id`),
    db.query<{ email: string; role: AdminRole; expires_at: Date; created_by: string }>(`SELECT email, role, expires_at, created_by FROM admin_invites WHERE used_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ORDER BY created_at DESC`),
  ]);
  return (
    <>
      <PageHeader title="Accès & équipe" subtitle="Les personnes autorisées à entrer dans le back-office, et ce qu'elles peuvent y faire." />
      <Card>
        <ul className="divide-y divide-line">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-4 py-3.5 md:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold">
                  {u.email} {u.id === me.id && <span className="font-normal text-muted">(vous)</span>}{" "}
                  {u.totp_enabled ? (
                    <span className="ms-1 rounded bg-emerald-50 px-1.5 py-px text-[11px] font-semibold text-success">2FA</span>
                  ) : (
                    <span className="ms-1 rounded bg-accent-soft px-1.5 py-px text-[11px] font-semibold text-accent-ink">sans 2FA</span>
                  )}
                </p>
                <p className="text-[13px] text-muted">
                  <span className="font-semibold text-ink/80">{ROLE_LABELS[u.role] ?? u.role}</span> · {ROLE_HELP[u.role]}
                </p>
                <p className="text-xs text-muted">
                  Créé le {formatDate(new Date(u.created_at).toISOString(), false)} · {u.last_login_at ? `dernière connexion le ${formatDate(new Date(u.last_login_at).toISOString())}` : "jamais connecté"}
                </p>
              </div>
              {u.id !== me.id && u.totp_enabled && <ResetTotpButton id={u.id} email={u.email} />}
              {u.id !== me.id && <DeleteUserButton id={u.id} email={u.email} />}
            </li>
          ))}
        </ul>
      </Card>
      {invites.length > 0 && (
        <Card className="mt-5">
          <h2 className="border-b border-line px-5 py-4 font-extrabold">Invitations en attente</h2>
          <ul className="divide-y divide-line">
            {invites.map((i) => (
              <li key={i.email} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{i.email}</p>
                  <p className="text-xs text-muted">
                    {ROLE_LABELS[i.role] ?? i.role} · expire le {formatDate(new Date(i.expires_at).toISOString())}
                  </p>
                </div>
                <RevokeInviteButton email={i.email} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="mt-5 p-5">
        <h2 className="font-extrabold">Inviter une personne</h2>
        <p className="mb-4 text-xs text-muted">Chaque personne a son propre accès : elle choisit elle-même son mot de passe grâce au lien. Aucun mot de passe ne transite par vous.</p>
        <InviteForm />
        <details className="mt-5 rounded-btn bg-surface p-4">
          <summary className="cursor-pointer text-[13px] font-semibold">Ou créer l&apos;accès directement avec un mot de passe</summary>
          <div className="mt-4">
            <NewUserForm />
          </div>
        </details>
      </Card>

    </>
  );
}
