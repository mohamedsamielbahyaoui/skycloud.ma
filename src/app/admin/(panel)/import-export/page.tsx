import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { Card, PageHeader } from "@/components/admin/ui";
import { ImportWizard } from "@/components/admin/ImportWizard";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "Import / export" };

const EXPORTS = [
  ["produits", "Produits", "Référence, prix, promotion, stock, visibilité."],
  ["commandes", "Commandes", "Client, articles, montants et statut."],
  ["clients", "Clients", "Téléphone, nombre de commandes, total."],
] as const;

export default async function Page() {
  await requireManager();
  const [last] = await (await getDb()).query<{ id: number }>(`SELECT id FROM import_backups WHERE undone_at IS NULL ORDER BY id DESC LIMIT 1`);
  return (
    <>
      <PageHeader title="Import / export" subtitle="Mettez à jour prix, stocks et fiches en masse depuis Excel. Exports au format CSV, lisibles dans Excel, LibreOffice ou Google Sheets." />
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
            1. Exportez les produits · 2. Modifiez prix, promotions, stocks ou visibilité dans Excel · 3. Déposez le fichier ici (Excel ou CSV) : vous voyez chaque changement avant de valider. Colonne vide = valeur inchangée. Un « slug »
            inconnu crée un produit (nom, catégorie et prix requis).
          </p>
          <ImportWizard canUndo={!!last} />
        </Card>
      </div>

    </>
  );
}
