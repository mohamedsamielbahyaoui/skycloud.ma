/** Studio de l'accueil côté serveur : version en ligne, brouillon, historique et aperçu. */
import { cache } from "react";
import { cookies } from "next/headers";
import { unstable_cache } from "next/cache";
import { getAdmin } from "./auth";
import { getDb } from "./db";
import { DEFAULT_LAYOUT, normalizeLayout, type HomeLayout } from "./studio-pure";

export * from "./studio-pure";

export const PREVIEW_COOKIE = "home_preview";

type Row = { id: number; status: string; data: unknown; note: string; created_by: string; created_at: string | Date; published_at: string | Date | null };

const loadPublished = unstable_cache(
  async () => {
    const [row] = await (await getDb()).query<Row>(`SELECT data FROM home_versions WHERE status = 'published' ORDER BY id DESC LIMIT 1`);
    return row ? normalizeLayout(row.data) : DEFAULT_LAYOUT;
  },
  ["home-layout"],
  { tags: ["store"] },
);

export async function getPublishedLayout(): Promise<HomeLayout> {
  return loadPublished();
}

export async function getDraft() {
  const [row] = await (await getDb()).query<Row>(`SELECT * FROM home_versions WHERE status = 'draft' ORDER BY id DESC LIMIT 1`);
  return row ? { layout: normalizeLayout(row.data), savedAt: new Date(row.created_at).toISOString(), by: row.created_by } : null;
}

export type HomeVersion = { id: number; note: string; by: string; publishedAt: string; live: boolean };

export async function listVersions(): Promise<HomeVersion[]> {
  const rows = await (await getDb()).query<Row>(`SELECT id, note, created_by, published_at FROM home_versions WHERE status = 'published' ORDER BY id DESC LIMIT 20`);
  return rows.map((r, i) => ({ id: r.id, note: r.note, by: r.created_by, publishedAt: new Date(r.published_at ?? Date.now()).toISOString(), live: i === 0 }));
}

/**
 * Accueil à afficher : la version en ligne, ou le brouillon pour un membre de l'équipe
 * qui a demandé un aperçu depuis le Studio (les visiteurs ne voient jamais le brouillon).
 */
export const getHomeLayout = cache(async (): Promise<{ layout: HomeLayout; preview: boolean }> => {
  if ((await cookies()).get(PREVIEW_COOKIE)?.value === "1" && (await getAdmin())) {
    const draft = await getDraft();
    return { layout: draft?.layout ?? (await getPublishedLayout()), preview: true };
  }
  return { layout: await getPublishedLayout(), preview: false };
});
