import type { Metadata } from "next";
import { requireManager } from "@/lib/auth";
import { collectMedia } from "@/lib/media";
import { PageHeader } from "@/components/admin/ui";
import { MediaLibrary } from "@/components/admin/MediaLibrary";

export const metadata: Metadata = { title: "Médiathèque" };

export default async function MediasPage() {
  await requireManager();
  const items = await collectMedia();
  return (
    <>
      <PageHeader title="Médiathèque" subtitle="Toutes les photos du site au même endroit : où chacune est utilisée, remplacement en un clic partout, ajout et nettoyage." />
      <MediaLibrary items={items} />
    </>
  );
}
