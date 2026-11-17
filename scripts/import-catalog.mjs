#!/usr/bin/env node
/**
 * Importe un catalogue public (format Snipe Phone) dans catalog/data + public/catalog.
 * N'importe QUE des données produit publiques : aucune commande, aucun client.
 *
 * Usage : node scripts/import-catalog.mjs --source=https://snipephone.ma [--lang=fr] [--no-images]
 */
import fs from "node:fs/promises";
import path from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);
const SOURCE = (args.source || "https://snipephone.ma").replace(/\/$/, "");
const LANG = args.lang || "fr";
const WITH_IMAGES = !args["no-images"];
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA_DIR = path.join(ROOT, "catalog", "data");
const IMG_DIR = path.join(ROOT, "public", "catalog");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, as = "text") {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "catalog-importer/1.0" } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return as === "buffer" ? Buffer.from(await res.arrayBuffer()) : await res.text();
    } catch (e) {
      if (i === 2) throw e;
      await sleep(800 * (i + 1));
    }
  }
}

/** Catégories de secours pour les produits que la source n'a pas classés. */
const FALLBACK_CATEGORIES = [
  { slug: "batteries-externes", name: "Batteries externes", match: /power-?bank|\d+-000-mah/ },
  { slug: "accessoires", name: "Accessoires", match: /.*/ },
];
const usedFallbacks = new Set();
function guessCategory(p) {
  const hit = FALLBACK_CATEGORIES.find((c) => c.match.test(`${p.slug} ${p.name}`.toLowerCase()));
  usedFallbacks.add(hit.slug);
  return hit.slug;
}

function initialData(html) {
  const m = html.match(/<script type="application\/json" id="snipe-initial-data">([\s\S]*?)<\/script>/);
  if (!m) throw new Error("Données initiales introuvables");
  return JSON.parse(m[1]);
}

async function saveImage(remote, dir, name) {
  const file = path.join(dir, `${name}.webp`);
  try {
    await fs.access(file);
  } catch {
    const buf = await get(SOURCE + remote, "buffer");
    await fs.writeFile(file, buf);
  }
  return "/" + path.relative(path.join(ROOT, "public"), file).split(path.sep).join("/");
}

async function main() {
  console.log(`→ Source : ${SOURCE} (${LANG})`);
  const sitemap = await get(`${SOURCE}/sitemap.xml`);
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1])
    .filter((u) => u.includes(`/${LANG}/produits/`));
  console.log(`→ ${urls.length} produits trouvés`);

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(IMG_DIR, { recursive: true });

  let taxonomy = null;
  const products = [];
  for (const [i, url] of urls.entries()) {
    const data = initialData(await get(url));
    taxonomy ??= data.taxonomy;
    const p = data.product;
    if (!p || !p.active) continue;

    let images = p.images ?? [];
    if (WITH_IMAGES) {
      const dir = path.join(IMG_DIR, p.slug);
      await fs.mkdir(dir, { recursive: true });
      images = [];
      for (const [n, img] of (p.images ?? []).entries()) images.push(await saveImage(img, dir, String(n + 1)));
    }

    products.push({
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      nameAr: p.name_ar || null,
      brand: p.brand,
      category: p.category || guessCategory(p),
      subcategory: p.subcategory || null,
      price: p.price,
      promoPrice: p.promo_price ?? null,
      stock: p.stock,
      condition: p.condition,
      shortDescription: p.short_description || "",
      description: p.description || "",
      images,
      attributes: p.attributes || {},
      variants: p.variants || [],
      warranty: p.warranty || null,
      featured: !!p.featured,
      isNew: !!p.is_new,
      createdAt: p.created_at,
    });
    process.stdout.write(`\r  ${i + 1}/${urls.length} ${p.slug.padEnd(60).slice(0, 60)}`);
    await sleep(150); // politesse envers le serveur source
  }
  console.log();

  const categories = [];
  for (const c of (taxonomy?.categories ?? []).filter((c) => c.active).sort((a, b) => a.order - b.order)) {
    let image = null;
    if (WITH_IMAGES && c.image) {
      const dir = path.join(IMG_DIR, "_categories");
      await fs.mkdir(dir, { recursive: true });
      image = await saveImage(c.image, dir, c.slug);
    }
    categories.push({ slug: c.slug, name: c.name, nameAr: c.name_ar || null, image, specKeys: c.attributes || [] });
  }
  for (const f of FALLBACK_CATEGORIES.filter((f) => usedFallbacks.has(f.slug))) {
    const first = products.find((p) => p.category === f.slug);
    categories.push({ slug: f.slug, name: f.name, nameAr: null, image: first?.images[0] ?? null, specKeys: [] });
  }
  const brands = (taxonomy?.brands ?? [])
    .filter((b) => b.active)
    .sort((a, b) => a.order - b.order)
    .map((b) => ({ slug: b.slug, name: b.name }));

  await fs.writeFile(path.join(DATA_DIR, "products.json"), JSON.stringify(products, null, 2));
  await fs.writeFile(path.join(DATA_DIR, "categories.json"), JSON.stringify(categories, null, 2));
  await fs.writeFile(path.join(DATA_DIR, "brands.json"), JSON.stringify(brands, null, 2));
  console.log(`✓ ${products.length} produits, ${categories.length} catégories, ${brands.length} marques`);
}

main().catch((e) => {
  console.error("✗", e.message);
  process.exit(1);
});
