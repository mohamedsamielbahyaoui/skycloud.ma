import type { Metadata } from "next";
import { requireOwner, ROLE_LABELS, type AdminRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { Card, PageHeader } from "@/components/admin/ui";
import { DeleteUserButton, NewUserForm, PasswordForm } from "@/components/admin/TeamForms";

export const metadata: Metadata = { title: "Utilisateurs" };

export default async function UsersPage() {
  const me = await requireOwner();
  const users = await (await getDb()).query<{ id: number; email: string; role: AdminRole; created_at: Date }>(`SELECT id, email, role, created_at FROM admin_users ORDER BY id`);
  return (
    <>
      <PageHeader title="Utilisateurs" subtitle="Les personnes autorisées à entrer dans le back-office, et ce qu'elles peuvent y faire." />
      <Card>
        <ul className="divide-y divide-line">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-4 py-3.5 md:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold">
                  {u.email} {u.id === me.id && <span className="font-normal text-muted">(vous)</span>}
                </p>
                <p className="text-[13px] text-muted">
                  {ROLE_LABELS[u.role] ?? u.role} · créé le {formatDate(new Date(u.created_at).toISOString(), false)}
                </p>
              </div>
              {u.id !== me.id && <DeleteUserButton id={u.id} email={u.email} />}
            </li>
          ))}
        </ul>
      </Card>
      <Card className="mt-5 p-5">
        <h2 className="mb-4 font-extrabold">Ajouter un compte</h2>
        <NewUserForm />
      </Card>
      <Card className="mt-5 p-5">
        <h2 className="mb-4 font-extrabold">Mon mot de passe</h2>
        <PasswordForm />
      </Card>
    </>
  );
}
