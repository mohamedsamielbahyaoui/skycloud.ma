/** Réduit et convertit une image en WebP dans le navigateur avant l'envoi (max 1200 px). */
export async function compressImage(file: File, max = 1200, quality = 0.86, opaque = true): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  if (opaque) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", quality);
}

export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/* ───────── Palette tirée du logo ───────── */

const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
const lum = (r: number, g: number, b: number) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

/**
 * Couleur dominante d'un logo (les gris, blancs et noirs sont ignorés), assombrie si besoin
 * pour qu'un texte blanc reste lisible dessus (contraste 4,5:1). Renvoie null si le logo n'a pas de couleur.
 */
export async function paletteFromLogo(src: string): Promise<{ accent: string; dark: string } | null> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((ok, ko) => {
    img.onload = () => ok();
    img.onerror = () => ko(new Error("Logo illisible"));
    img.src = src;
  });
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  // Regroupe les pixels colorés par teinte (24 familles), pondérés par leur saturation
  const buckets = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (a < 128) continue;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    if (sat < 0.25 || max < 50) continue;
    let h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
    if (h < 0) h += 6;
    const k = buckets[Math.min(23, Math.floor(h * 4))];
    k.w += sat;
    k.r += r * sat;
    k.g += g * sat;
    k.b += b * sat;
  }
  const best = buckets.reduce((a, b) => (b.w > a.w ? b : a));
  if (best.w < 8) return null;
  let [r, g, b] = [best.r / best.w, best.g / best.w, best.b / best.w];
  for (let n = 0; n < 40 && 1.05 / (lum(r, g, b) + 0.05) < 4.5; n++) [r, g, b] = [r * 0.95, g * 0.95, b * 0.95];
  // Couleur d'enseigne : un anthracite très légèrement teinté par la couleur du logo
  const mix = (c: number, base: number) => base * 0.88 + c * 0.12;
  return { accent: toHex(r, g, b), dark: toHex(mix(r, 34), mix(g, 38), mix(b, 42)) };
}
