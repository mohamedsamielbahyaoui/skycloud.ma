import type { Metadata } from "next";
import { requireManager } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { builtInBrandLogo } from "@/lib/brand-logos";
import { Card, PageHeader } from "@/components/admin/ui";
import { BrandLogoRow } from "@/components/admin/BrandLogoRow";
import { AddBrandButton } from "@/components/admin/AddBrandButton";

export const metadata: Metadata = { title: "Marques" };

export default async function BrandsPage() {
  await requireManager();
  const brands = await (await getDb()).query<{ slug: string; name: string; logo: string | null; n: number }>(
    `SELECT b.slug, b.name, b.logo, (SELECT count(*) FROM products p WHERE p.brand = b.slug) AS n FROM brands b ORDER BY b.name COLLATE NOCASE`,
  );
  return (
    <>
      <PageHeader
        title="Marques"
        subtitle="Le logo de chaque marque apparaît sur la page d'accueil, les fiches et les cartes produit. Sans logo, le nom est affiché. Formats : SVG ou PNG à fond transparent."
      >
        <AddBrandButton />
      </PageHeader>
      <Card>
        <ul className="divide-y divide-line">
          {brands.map((b) => (
            <BrandLogoRow
              key={b.slug}
              slug={b.slug}
              name={b.name}
              products={Number(b.n)}
              logo={b.logo ?? builtInBrandLogo(b.slug)}
              uploaded={!!b.logo}
            />
          ))}
        </ul>
      </Card>
    </>
  );
}
