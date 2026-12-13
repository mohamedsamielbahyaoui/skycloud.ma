/**
 * Logos des marques : une seule source pour l'accueil, les fiches produit, les cartes et le back-office.
 *  1. logo envoyé depuis le back-office (colonne brands.logo) ;
 *  2. sinon logo officiel livré avec le site (dossier public/brands) ;
 *  3. sinon rien : le nom de la marque est affiché.
 * Liste écrite en dur : sur Cloudflare Workers le dossier public n'est pas lisible par le code.
 * Nouveau fichier dans public/brands → l'ajouter ici.
 */
const FILES: Record<string, string> = {
  anker: "anker.svg",
  apple: "apple.svg",
  benq: "benq.svg",
  cudy: "cudy.png",
  dahua: "dahua.svg",
  ezviz: "ezviz.svg",
  goui: "goui.png",
  hiksemi: "hiksemi.png",
  hikvision: "hikvision.svg",
  huawei: "huawei.svg",
  imou: "imou.svg",
  "ip-com": "ip-com.png",
  jbl: "jbl.svg",
  kieslect: "kieslect.png",
  "lb-link": "lb-link.png",
  logitech: "logitech.svg",
  patriot: "patriot.svg",
  qcy: "qcy.png",
  redragon: "redragon.svg",
  ruijie: "ruijie.svg",
  samsung: "samsung.svg",
  seagate: "seagate.svg",
  tapo: "tapo.svg",
  tcl: "tcl.svg",
  toshiba: "toshiba.svg",
  "tp-link": "tp-link.svg",
  ugreen: "ugreen.png",
  uniarch: "uniarch.png",
  uniview: "uniview.svg",
  "western-digital": "western-digital.svg",
  xiaomi: "xiaomi.svg",
};

/** Logo officiel livré avec le site, s'il existe. */
export function builtInBrandLogo(slug: string): string | null {
  const file = FILES[slug];
  return file ? `/brands/${file}` : null;
}

/** Logo à afficher pour une marque : celui envoyé depuis le back-office, sinon celui livré avec le site. */
export function brandLogo(slug: string, uploaded?: string | null): string | null {
  return uploaded || builtInBrandLogo(slug);
}
