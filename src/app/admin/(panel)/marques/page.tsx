import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { requireManager } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Card, PageHeader } from "@/components/admin/ui";
import { BrandLogoRow } from "@/components/admin/BrandLogoRow";

export const metadata: Metadata = { title: "Marques" };

export default async function BrandsPage() {
  await requireManager();
  const brands = await (await getDb()).query<{ slug: string; name: string; logo: string | null; n: number }>(
    `SELECT b.slug, b.name, b.logo, (SELECT count(*)::int FROM products p WHERE p.brand = b.slug) AS n FROM brands b ORDER BY b.name`,
  );
  let files = new Map<string, string>();
  try {
    files = new Map(fs.readdirSync(path.join(process.cwd(), "public", "brands")).map((f) => [f.replace(/\.\w+$/, ""), `/brands/${f}`]));
  } catch {}
  return (
    <>
      <PageHeader title="Marques" subtitle="Le logo de chaque marque apparaît sur la page d'accueil. Sans logo, le nom est affiché. Formats : SVG ou PNG à fond transparent." />
      <Card>
        <ul className="divide-y divide-line">
          {brands
            .filter((b) => b.n > 0)
            .map((b) => (
              <BrandLogoRow key={b.slug} slug={b.slug} name={b.name} logo={b.logo ?? files.get(b.slug) ?? null} uploaded={!!b.logo} />
            ))}
        </ul>
      </Card>
    </>
  );
}
