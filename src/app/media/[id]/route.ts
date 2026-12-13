import { getDb } from "@/lib/db";
import { getBlob } from "@/lib/media-store";
/** Sert les images envoyées depuis le back-office (logo, photos produit), stockées dans D1 (ou R2 s'il est branché). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{16,40}$/.test(id)) return new Response("Introuvable", { status: 404 });
  const [m] = await (await getDb()).query<{ mime: string }>(`SELECT mime FROM media WHERE id = $1`, [id]);
  if (!m) return new Response("Introuvable", { status: 404 });
  const bytes = await getBlob(id);
  if (!bytes) return new Response("Introuvable", { status: 404 });
  return new Response(bytes, {
    headers: {
      "Content-Type": m.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // Un SVG envoyé ne peut exécuter aucun script, même ouvert directement
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
