import { describe, expect, it } from "vitest";
import { changesPublicPages, fromSharedRow, isProbe, isStorable, mediaCacheId, pageCacheId, sharedHeaders } from "@/lib/page-cache";

const req = (path: string, init: { method?: string; headers?: Record<string, string>; host?: string } = {}) => ({
  method: init.method ?? "GET",
  url: `https://${init.host ?? "skycloud.ma"}${path}`,
  headers: new Headers({ "cf-visitor": '{"scheme":"https"}', ...init.headers }),
});

describe("mémoire des pages publiques", () => {
  it("met en mémoire les pages publiques, par langue", () => {
    expect(pageCacheId(req("/"))).toBe("fr/");
    expect(pageCacheId(req("/produit/imou-ranger-2-3k"))).toBe("fr/produit/imou-ranger-2-3k");
    expect(pageCacheId(req("/categories", { headers: { cookie: "a=1; lang=ar" } }))).toBe("ar/categories");
    expect(pageCacheId(req("/contact", { headers: { cookie: "lang=xx" } }))).toBe("fr/contact");
    expect(pageCacheId(req("/search-index.json"))).toBe("fr/search-index.json");
  });

  it("garde les filtres utiles du catalogue, triés, et ignore les autres paramètres", () => {
    expect(pageCacheId(req("/boutique?tri=prix-asc&marque=imou&utm_source=fb"))).toBe("fr/boutique?marque=imou&tri=prix-asc");
    expect(pageCacheId(req("/categorie/cameras?c.R%C3%A9solution=3K"))).toBe("fr/categorie/cameras?c.R%C3%A9solution=3K");
    expect(pageCacheId(req("/produit/x?utm_source=fb"))).toBe("fr/produit/x");
    expect(pageCacheId(req("/recherche?q=disque"))).toBe("fr/recherche?q=disque");
  });

  it("ne met jamais en mémoire les pages personnelles, l'admin ni les requêtes internes", () => {
    for (const p of ["/panier", "/commande", "/compte", "/favoris", "/admin", "/admin/produits", "/commande/confirmation/abc", "/commande/mes-commandes", "/devis"])
      expect(pageCacheId(req(p))).toBeNull();
    expect(pageCacheId(req("/", { method: "POST" }))).toBeNull();
    expect(pageCacheId(req("/", { headers: { rsc: "1" } }))).toBeNull();
    expect(pageCacheId(req("/boutique?_rsc=abc"))).toBeNull();
    expect(pageCacheId(req("/", { headers: { "next-action": "x" } }))).toBeNull();
    expect(pageCacheId(req("/", { headers: { cookie: "home_preview=1" } }))).toBeNull();
  });

  it("laisse Next.js gérer les redirections www et http", () => {
    expect(pageCacheId(req("/", { host: "www.skycloud.ma" }))).toBeNull();
    expect(pageCacheId(req("/", { headers: { "cf-visitor": '{"scheme":"http"}' } }))).toBeNull();
  });

  it("met en mémoire les images envoyées depuis l'admin", () => {
    expect(mediaCacheId(req("/media/0123456789abcdef"))).toBe("/media/0123456789abcdef");
    expect(mediaCacheId(req("/media/../etc"))).toBeNull();
  });

  it("renouvelle la mémoire après une action de l'admin ou une commande", () => {
    expect(changesPublicPages({ method: "POST", url: "https://skycloud.ma/admin/produits/3" }, 200)).toBe(true);
    expect(changesPublicPages({ method: "POST", url: "https://skycloud.ma/commande" }, 200)).toBe(true);
    expect(changesPublicPages({ method: "POST", url: "https://skycloud.ma/contact" }, 200)).toBe(false);
    expect(changesPublicPages({ method: "GET", url: "https://skycloud.ma/admin" }, 200)).toBe(false);
    expect(changesPublicPages({ method: "POST", url: "https://skycloud.ma/admin" }, 500)).toBe(false);
  });

  it("ne garde que les réponses réussies sans cookie", () => {
    expect(isStorable({ status: 200, headers: new Headers() })).toBe(true);
    expect(isStorable({ status: 404, headers: new Headers() })).toBe(false);
    expect(isStorable({ status: 200, headers: new Headers({ "set-cookie": "a=1" }) })).toBe(false);
  });
});

describe("version précédente plutôt qu'une erreur", () => {
  it("considère une copie à jour seulement si les données n'ont pas changé et depuis moins de 24 h", async () => {
    const { isFresh } = await import("@/lib/page-cache");
    const now = Date.now();
    expect(isFresh({ version: "5", time: now - 1000 }, "5", now)).toBe(true);
    expect(isFresh({ version: "4", time: now - 1000 }, "5", now)).toBe(false);
    expect(isFresh({ version: "5", time: now - 25 * 3600 * 1000 }, "5", now)).toBe(false);
    expect(isFresh({ version: null, time: now }, "5", now)).toBe(false);
  });
  it("affiche une page d'attente qui se recharge seule, sans injection", async () => {
    const { waitingPage } = await import("@/lib/page-cache");
    const html = waitingPage('/produit/x"><script>');
    expect(html).toContain('http-equiv="refresh"');
    expect(html).not.toContain("<script>");
  });
});

describe("robots pirates", () => {
  it("reconnaît les fichiers sensibles recherchés", () => {
    for (const p of ["/.env", "/.env.production", "/server/.env", "/api/.env", "/serviceAccountKey.json", "/gcp-credentials.json", "/terraform.tfstate.backup", "/config.yaml", "/appsettings.json", "/.git/config", "/wp-login.php", "/backup.sql", "/%2Eenv"])
      expect(isProbe(p), p).toBe(true);
  });
  it("répond tout de suite pour les fichiers absents que les robots demandent", () => {
    for (const p of ["/ads.txt", "/app-ads.txt", "/security.txt", "/.well-known/security.txt", "/humans.txt"]) expect(isProbe(p), p).toBe(true);
  });
  it("laisse passer toutes les vraies adresses du site", () => {
    for (const p of ["/", "/boutique", "/categories", "/categorie/disques-durs", "/produit/seagate-ironwolf-4to", "/contact", "/robots.txt", "/sitemap.xml", "/search-index.json", "/icon.png", "/apple-icon.png", "/opengraph-image.png", "/media/72d790e6aebd0cfcfb3e66c6", "/catalog/x/1.webp", "/_next/static/chunks/main.js", "/_next/data/a.json", "/.well-known/assetlinks.json", "/admin", "/compte"])
      expect(isProbe(p), p).toBe(false);
  });
});

describe("copie commune à tous les centres Cloudflare", () => {
  it("restitue la page, ses en-têtes et sa version", async () => {
    const headers = new Headers({ "content-type": "text/html; charset=utf-8", "x-original-cache-control": "private, no-cache", "x-sc-version": "old", "x-sc-time": "1" });
    const saved = sharedHeaders(headers);
    expect(saved).not.toContain("x-sc-version");
    const page = fromSharedRow({ version: "42", time: 1000, headers: saved, body: "<html>é</html>" })!;
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(page.headers.get("x-original-cache-control")).toBe("private, no-cache");
    expect(page.headers.get("x-sc-version")).toBe("42");
    expect(page.headers.get("x-sc-time")).toBe("1000");
    expect(await page.text()).toBe("<html>é</html>");
  });

  it("ignore une copie absente ou illisible", () => {
    expect(fromSharedRow(null)).toBeNull();
    expect(fromSharedRow({ version: "1", time: 1, headers: "{pas du json", body: "x" })).toBeNull();
    expect(fromSharedRow({ version: "1", time: 1, headers: '{"a":1}', body: "x" })).toBeNull();
  });
});

describe("relance après un calcul refusé", () => {
  it("le paramètre de relance ne change pas la page gardée en mémoire", () => {
    expect(pageCacheId(req("/recherche?q=air%20tag&_sc=1"))).toBe(pageCacheId(req("/recherche?q=air%20tag")));
    expect(pageCacheId(req("/produit/xiaomi-tag?_sc=2"))).toBe("fr/produit/xiaomi-tag");
  });
});
