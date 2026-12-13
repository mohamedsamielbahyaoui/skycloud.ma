"use server";

/** Médiathèque : ajout, remplacement partout et suppression des photos inutilisées. */
import { revalidatePath, revalidateTag } from "next/cache";
import { requireManager } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { getStore } from "@/lib/store";
import { deleteBlob } from "@/lib/media-store";
import { collectMedia, IMAGE_MIMES, isStoredUrl, replaceEverywhere, storeDataUrl } from "@/lib/media";

type Result = { ok: true; message: string; urls?: string[] } | { ok: false; error: string };

const refresh = () => {
  revalidateTag("catalog");
  revalidateTag("store");
  revalidatePath("/admin/medias");
};

export async function uploadMedia(dataUrls: string[]): Promise<Result> {
  await requireManager();
  if (!Array.isArray(dataUrls) || !dataUrls.length) return { ok: false, error: "Aucune photo reçue." };
  if (dataUrls.length > 12) return { ok: false, error: "12 photos maximum par envoi." };
  try {
    const urls: string[] = [];
    for (const d of dataUrls) urls.push(await storeDataUrl(String(d), IMAGE_MIMES, 1200 * 1024));
    await audit("media.ajoute", `${urls.length} photo${urls.length > 1 ? "s" : ""}`);
    revalidatePath("/admin/medias");
    return { ok: true, message: `${urls.length} photo${urls.length > 1 ? "s ajoutées" : " ajoutée"} à la médiathèque.`, urls };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Envoi impossible." };
  }
}

/** Remplace une photo par une nouvelle, partout où elle est utilisée. */
export async function replaceMedia(from: string, dataUrl: string): Promise<Result> {
  await requireManager();
  if (typeof from !== "string" || !isStoredUrl(from)) return { ok: false, error: "Photo d'origine inconnue." };
  try {
    const to = await storeDataUrl(String(dataUrl), IMAGE_MIMES, 1200 * 1024);
    const store = await getStore();
    let n = 0;
    n = await replaceEverywhere(await getDb(), from, to, store);
    refresh();
    await audit("media.remplace", from, `→ ${to} (${n} emplacement${n > 1 ? "s" : ""})`);
    return { ok: true, message: n ? `Photo remplacée à ${n} endroit${n > 1 ? "s" : ""} du site.` : "Nouvelle photo enregistrée (l'ancienne n'était utilisée nulle part).", urls: [to] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Remplacement impossible." };
  }
}

/** Supprime définitivement une photo envoyée, seulement si plus rien ne l'utilise. */
export async function deleteMedia(urls: string[]): Promise<Result> {
  await requireManager();
  const list = (Array.isArray(urls) ? urls : []).filter((u) => typeof u === "string" && /^\/media\/[a-f0-9]{16,40}$/.test(u)).slice(0, 200);
  if (!list.length) return { ok: false, error: "Seules les photos envoyées depuis le back-office peuvent être supprimées." };
  const used = new Set((await collectMedia()).filter((m) => m.uses.length).map((m) => m.url));
  const free = list.filter((u) => !used.has(u));
  if (!free.length) return { ok: false, error: "Ces photos sont encore utilisées : remplacez-les ou retirez-les d'abord." };
  const db = await getDb();
  for (const u of free) {
    await db.query(`DELETE FROM media WHERE id = $1`, [u.slice(7)]);
    await deleteBlob(u.slice(7));
  }
  await audit("media.supprime", `${free.length} photo${free.length > 1 ? "s" : ""}`);
  revalidatePath("/admin/medias");
  const kept = list.length - free.length;
  return { ok: true, message: `${free.length} photo${free.length > 1 ? "s supprimées" : " supprimée"}.${kept ? ` ${kept} encore utilisée${kept > 1 ? "s" : ""}, conservée${kept > 1 ? "s" : ""}.` : ""}` };
}

/** Liste pour le sélecteur de photo (Studio de l'accueil). */
export async function listMediaForPicker(): Promise<{ url: string; label: string }[]> {
  await requireManager();
  return (await collectMedia())
    .filter((m) => !m.uses.some((u) => u.type === "commande") || m.uses.length > 1)
    .map((m) => ({ url: m.url, label: m.uses[0]?.label ?? "Photo envoyée (non utilisée)" }));
}
