/**
 * Photos des e-mails : JPEG carré sur fond blanc, à partir des images du site (WebP, PNG détourés…).
 * Outlook pour Windows n'affiche pas le WebP, et un PNG détouré devient noir dans certains lecteurs.
 *   /email-img?src=/catalog/<produit>/1.webp&w=160
 * Seules les images du site sont acceptées (catalogue, photos envoyées depuis l'admin, logo).
 */
import { onWorkers } from "@/lib/db";
import { getBlob } from "@/lib/media-store";

const SAFE_SRC = /^\/(?:catalog|brand)\/[\w./-]+\.(?:webp|png|jpe?g|gif|avif)$|^\/media\/[a-f0-9]{16,40}$/i;

type ImagesEnv = {
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  IMAGES?: {
    input: (s: ReadableStream) => {
      transform: (t: Record<string, unknown>) => { output: (o: Record<string, unknown>) => Promise<{ image: () => ReadableStream; contentType: () => string }> };
    };
  };
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const src = url.searchParams.get("src") ?? "";
  const w = Math.min(600, Math.max(48, Number(url.searchParams.get("w")) || 160));
  if (!SAFE_SRC.test(src) || src.includes("..")) return new Response("Image refusée", { status: 400 });

  // Hors Workers (développement) : l'image d'origine suffit
  if (!onWorkers) return Response.redirect(new URL(src, url.origin), 302);

  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = (await getCloudflareContext({ async: true })) as unknown as { env: ImagesEnv };

  let source: ReadableStream | null = null;
  let mime = "image/webp";
  if (src.startsWith("/media/")) {
    const bytes = await getBlob(src.slice(7));
    if (bytes) source = new Response(bytes).body;
  } else if (env.ASSETS) {
    const r = await env.ASSETS.fetch(new Request(new URL(src, url.origin)));
    if (r.ok && r.body) {
      source = r.body;
      mime = r.headers.get("content-type") ?? mime;
    }
  }
  if (!source) return new Response("Introuvable", { status: 404 });

  const headers = { "Cache-Control": "public, max-age=604800", "X-Content-Type-Options": "nosniff" };
  if (env.IMAGES) {
    try {
      const out = await env.IMAGES.input(source)
        .transform({ width: w, height: w, fit: "pad", background: "#FFFFFF" })
        .output({ format: "image/jpeg", quality: 85 });
      return new Response(out.image(), { headers: { ...headers, "Content-Type": out.contentType() } });
    } catch (e) {
      console.error("[email-img] conversion impossible", src, e);
      // Le flux a pu être consommé : on relit l'image d'origine
      return Response.redirect(new URL(src, url.origin), 302);
    }
  }
  return new Response(source, { headers: { ...headers, "Content-Type": mime } });
}
