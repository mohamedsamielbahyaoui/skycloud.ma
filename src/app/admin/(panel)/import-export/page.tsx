import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { ImportForm, PasswordForm } from "@/components/admin/TeamForms";

export const metadata: Metadata = { title: "Import / export" };

const EXPORTS = [
  ["produits", "Produits", "Référence, prix, promotion, stock, visibilité."],
  ["commandes", "Commandes", "Client, articles, montants et statut."],
  ["clients", "Clients", "Téléphone, nombre de commandes, total."],
] as const;

export default async function Page() {
  const me = await requireAdmin();
  return (
    <>
      <PageHeader title="Import / export" subtitle="Fichiers CSV lisibles dans Excel, LibreOffice ou Google Sheets." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-1 font-extrabold">Exporter</h2>
          <p className="mb-4 text-[13px] text-muted">Ces fichiers contiennent des données clients : ne les partagez pas.</p>
          <ul className="grid gap-2.5">
            {EXPORTS.map(([type, label, hint]) => (
              <li key={type}>
                <a href={`/admin/export/${type}`} className="flex items-center gap-3 rounded-btn border border-line px-4 py-3 transition hover:border-ink/40">
                  <Download className="size-5 shrink-0 text-accent" />
                  <span>
                    <span className="block text-[14px] font-semibold">{label}</span>
                    <span className="text-[12.5px] text-muted">{hint}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="mb-1 font-extrabold">Importer des produits</h2>
          <p className="mb-4 text-[13px] leading-relaxed text-muted">
            Exportez les produits, modifiez prix, promotions et stocks dans votre tableur, puis réimportez le fichier. Une ligne dont le « slug » n&apos;existe pas crée un nouveau produit (nom, catégorie et prix requis). Si une ligne est
            invalide, rien n&apos;est modifié.
          </p>
          <ImportForm />
        </Card>
      </div>
      {me.role !== "admin" && (
        <Card className="mt-5 p-5">
          <h2 className="mb-4 font-extrabold">Mon mot de passe</h2>
          <PasswordForm />
        </Card>
      )}
    </>
  );
}
