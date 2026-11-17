import type { Metadata } from "next";
import { requireOwner } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { PageHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";

export const metadata: Metadata = { title: "Paramètres" };

export default async function SettingsPage() {
  await requireOwner();
  const { demoMode, currency, domain, ...settings } = await getStore();
  void currency;
  void domain;
  return (
    <>
      <PageHeader title="Paramètres du magasin" subtitle="Logo, couleurs, coordonnées, livraison et textes : tout se règle ici, sans toucher au code." />
      <SettingsForm settings={settings} demoMode={demoMode} />
    </>
  );
}
