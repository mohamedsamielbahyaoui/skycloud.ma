import type { Metadata } from "next";
import { requireAdmin, ROLE_HELP, ROLE_LABELS } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Card, PageHeader } from "@/components/admin/ui";
import { PasswordForm } from "@/components/admin/TeamForms";
import { TwoFactorCard } from "@/components/admin/TwoFactor";

export const metadata: Metadata = { title: "Mon compte" };

export default async function MyAccountPage() {
  const me = await requireAdmin();
  const [u] = await (await getDb()).query<{ totp_enabled: boolean }>(`SELECT totp_enabled FROM admin_users WHERE id = $1`, [me.id]);
  return (
    <>
      <PageHeader title="Mon compte" subtitle={`${me.email} · ${ROLE_LABELS[me.role]} : ${ROLE_HELP[me.role]}`} />
      <Card className="p-5 md:p-6">
        <h2 className="mb-3 font-extrabold">Double authentification</h2>
        <TwoFactorCard enabled={!!u?.totp_enabled} />
      </Card>
      <Card className="mt-5 p-5 md:p-6">
        <h2 className="mb-4 font-extrabold">Mon mot de passe</h2>
        <PasswordForm />
      </Card>
    </>
  );
}
