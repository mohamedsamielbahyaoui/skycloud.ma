"use server";

/** Studio de l'accueil : brouillon, aperçu, publication et historique. */
import { cookies } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { IMAGE_MIMES, storeDataUrl } from "@/lib/media";
import { DEFAULT_LAYOUT, normalizeLayout, PREVIEW_COOKIE, type HomeLayout } from "@/lib/studio";

type Result = { ok: true; message?: string; layout?: HomeLayout } | { ok: false; error: string };

/** Vérifie la description reçue et enregistre une éventuelle nouvelle photo de bannière. */
async function clean(payload: unknown): Promise<HomeLayout> {
  const layout = normalizeLayout(payload);
  if (layout.banner.image.startsWith("data:")) layout.banner.image = await storeDataUrl(layout.banner.image, IMAGE_MIMES, 1200 * 1024);
  return layout;
}

async function writeDraft(layout: HomeLayout, by: string) {
  await (await getDb()).tx(async (q) => {
    await q(`DELETE FROM home_versions WHERE status = 'draft'`);
    await q(`INSERT INTO home_versions (status, data, created_by) VALUES ('draft', $1::text::jsonb, $2)`, [JSON.stringify(layout), by]);
  });
}

export async function saveHomeDraft(payload: unknown): Promise<Result> {
  const me = await requireManager();
  try {
    const layout = await clean(payload);
    await writeDraft(layout, me.email);
    await audit("accueil.brouillon", "Brouillon enregistré");
    revalidatePath("/admin/accueil");
    return { ok: true, message: "Brouillon enregistré. Rien n'a changé sur le site.", layout };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

/** Publie la description envoyée : elle devient l'accueil visible par tous, l'ancienne reste dans l'historique. */
export async function publishHome(payload: unknown, note: string): Promise<Result> {
  const me = await requireManager();
  try {
    const layout = await clean(payload);
    await (await getDb()).tx(async (q) => {
      await q(`DELETE FROM home_versions WHERE status = 'draft'`);
      await q(`INSERT INTO home_versions (status, data, note, created_by, published_at) VALUES ('published', $1::text::jsonb, $2, $3, now())`, [
        JSON.stringify(layout),
        String(note ?? "").trim().slice(0, 120),
        me.email,
      ]);
      // Historique : les 30 dernières versions publiées suffisent
      await q(`DELETE FROM home_versions WHERE status = 'published' AND id NOT IN (SELECT id FROM home_versions WHERE status = 'published' ORDER BY id DESC LIMIT 30)`);
    });
    revalidateTag("store");
    revalidatePath("/", "layout");
    await audit("accueil.publie", String(note ?? "").trim().slice(0, 120) || "Nouvelle version en ligne");
    return { ok: true, message: "C'est en ligne : les visiteurs voient le nouvel accueil.", layout };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Publication impossible." };
  }
}

export async function discardHomeDraft(): Promise<Result> {
  await requireManager();
  await (await getDb()).query(`DELETE FROM home_versions WHERE status = 'draft'`);
  revalidatePath("/admin/accueil");
  return { ok: true, message: "Brouillon abandonné : retour à la version en ligne." };
}

/** Reprend une ancienne version (ou l'accueil d'origine) dans le brouillon, sans la publier. */
export async function restoreHomeVersion(id: number | "origine"): Promise<Result> {
  const me = await requireManager();
  let layout = DEFAULT_LAYOUT;
  if (id !== "origine") {
    const [row] = await (await getDb()).query<{ data: unknown; published_at: Date | string }>(`SELECT data, published_at FROM home_versions WHERE id = $1 AND status = 'published'`, [Number(id)]);
    if (!row) return { ok: false, error: "Version introuvable." };
    layout = normalizeLayout(row.data);
  }
  await writeDraft(layout, me.email);
  await audit("accueil.version", id === "origine" ? "Accueil d'origine" : `Version n° ${id}`);
  revalidatePath("/admin/accueil");
  return { ok: true, message: "Version reprise dans le brouillon. Vérifiez avec l'aperçu, puis publiez.", layout };
}

/** Aperçu : seul le navigateur de la personne connectée voit le brouillon, pendant une heure. */
export async function startHomePreview(payload: unknown): Promise<Result> {
  const saved = await saveHomeDraft(payload);
  if (!saved.ok) return saved;
  (await cookies()).set(PREVIEW_COOKIE, "1", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 3600 });
  return saved;
}

export async function stopHomePreview() {
  (await cookies()).delete(PREVIEW_COOKIE);
  redirect("/admin/accueil");
}
