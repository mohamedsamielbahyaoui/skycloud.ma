/**
 * Modèles des e-mails envoyés par le site (Resend).
 * HTML « à l'ancienne » (tableaux + styles en ligne) : c'est ce que Gmail, Outlook et Apple Mail affichent de façon fiable.
 * Toute donnée saisie par un client passe par esc() avant d'entrer dans le HTML.
 */
import type { Order } from "../orders";
import type { Store } from "../store";
import { formatDate, formatPrice, whatsappUrl } from "../format";

export type Email = { subject: string; html: string; text: string };

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const FONT = `Helvetica,Arial,sans-serif`;
const INK = "#0B1426";
const MUTED = "#5B6577";
const LINE = "#E3E8F0";
const SOFT = "#F3F6FB";

/** Adresse publique du site, sans « / » final. */
export const siteUrl = (store: Store) => `https://${store.domain.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

/** Image d'e-mail : convertie en JPEG carré sur fond blanc (Outlook ne lit pas le WebP). */
export function emailImage(store: Store, src: string | null | undefined, size = 160) {
  if (!src) return "";
  if (/^https?:\/\//.test(src)) return src;
  return `${siteUrl(store)}/email-img?src=${encodeURIComponent(src)}&w=${size}`;
}

const logoUrl = (store: Store) => {
  const l = store.identity.logoLight;
  return l && /\.(png|jpe?g|gif)$/i.test(l) ? (l.startsWith("http") ? l : `${siteUrl(store)}${l}`) : `${siteUrl(store)}/brand/logo-v3.png`;
};

/** 0612345678 → « 06 12 34 56 78 » */
const fmtPhone = (v: string) => v.replace(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");

const isPickup = (o: Order) => o.address === "Retrait en magasin" && !o.city;

/** Bouton « bulletproof » (lien en tableau, fonctionne aussi dans Outlook). */
function button(href: string, label: string, color: string, textColor = "#FFFFFF") {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr><td align="center" bgcolor="${color}" style="border-radius:10px;background:${color};">
<a href="${esc(href)}" target="_blank" style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:15px;font-weight:700;line-height:20px;color:${textColor};text-decoration:none;border-radius:10px;">${label}</a>
</td></tr></table>`;
}

/** Cadre commun : bandeau logo, carte blanche, pied de page du magasin. */
function layout(store: Store, opts: { preheader: string; body: string; footerNote?: string; contact?: boolean }) {
  const accent = store.theme.accent || "#1565C0";
  const site = siteUrl(store);
  const c = store.contact;
  const mail = c.email?.trim() || store.commerce.notifyEmail?.trim() || "";
  // Bas de l'e-mail : téléphone, WhatsApp et e-mail du magasin (empilés sur mobile)
  const contactCell = (label: string, value: string, href: string, color: string) =>
    `<td class="col" width="33%" align="center" valign="top" style="padding:4px;"><a href="${esc(href)}" target="_blank" style="display:block;padding:12px 8px;border:1px solid ${LINE};border-radius:12px;text-decoration:none;font-family:${FONT};">
<span style="display:block;font-size:11.5px;line-height:16px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:${color};">${label}</span>
<span style="display:block;margin-top:3px;font-size:14px;line-height:19px;font-weight:700;color:${INK};${label === "E-mail" ? "word-break:break-all;" : "white-space:nowrap;"}">${esc(value)}</span></a></td>`;
  const contactCells = [
    c.phone ? contactCell("Téléphone", c.phone, `tel:${c.phone.replace(/[^\d+]/g, "")}`, accent) : "",
    c.whatsapp ? contactCell("WhatsApp", c.phone || `+${c.whatsapp}`, `https://wa.me/${c.whatsapp}`, "#0D7A3E") : "",
    mail ? contactCell("E-mail", mail, `mailto:${mail}`, accent) : "",
  ].join("");
  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(store.identity.name)}</title>
<!--[if mso]><style>table,td,a,span{font-family:Arial,sans-serif !important;}</style><![endif]-->
<style>
  @media (max-width:620px){
    .card{border-radius:0 !important;}
    .pad{padding-left:20px !important;padding-right:20px !important;}
    .h1{font-size:22px !important;line-height:28px !important;}
    .col{display:block !important;width:100% !important;}
  }
  a{color:${accent};}
</style>
</head>
<body style="margin:0;padding:0;background:${SOFT};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${SOFT};font-size:1px;line-height:1px;">${esc(opts.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${SOFT}" style="background:${SOFT};">
<tr><td align="center" style="padding:24px 8px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
    <tr><td class="card" bgcolor="#FFFFFF" style="background:#FFFFFF;border-radius:16px;overflow:hidden;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" style="padding:26px 24px 22px;border-bottom:4px solid ${accent};">
          <a href="${site}" target="_blank" style="text-decoration:none;"><img src="${logoUrl(store)}" width="230" alt="${esc(store.identity.name)}" style="display:block;width:230px;max-width:70%;height:auto;border:0;margin:0 auto;"></a>
        </td></tr>
        <tr><td>${opts.body}</td></tr>
      </table>
    </td></tr>
    ${opts.contact !== false && contactCells ? `<tr><td style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>
    <tr><td class="card" bgcolor="#FFFFFF" style="background:#FFFFFF;border-radius:16px;padding:20px 18px;">
      <p style="margin:0 0 12px;text-align:center;font-family:${FONT};font-size:14px;line-height:20px;font-weight:800;color:${INK};">Une question ? Nous sommes là pour vous aider</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${contactCells}</tr></table>
    </td></tr>` : ""}
    <tr><td align="center" class="pad" style="padding:22px 28px 8px;font-family:${FONT};font-size:12.5px;line-height:19px;color:${MUTED};">
      <strong style="color:${INK};">${esc(store.identity.name)}</strong>${store.identity.tagline ? ` — ${esc(store.identity.tagline)}` : ""}<br>
      ${c.address ? `${esc(c.address)}<br>` : ""}
      <a href="${site}" target="_blank" style="color:${accent};text-decoration:none;font-weight:600;">${esc(site.replace(/^https:\/\//, ""))}</a>
      ${opts.footerNote ? `<br><span style="font-size:11.5px;color:#8A93A3;">${opts.footerNote}</span>` : ""}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

const p = (html: string, extra = "") => `<p style="margin:0 0 14px;font-family:${FONT};font-size:15px;line-height:23px;color:${INK};${extra}">${html}</p>`;
const h1 = (html: string) => `<h1 class="h1" style="margin:0 0 10px;font-family:${FONT};font-size:25px;line-height:31px;font-weight:800;color:${INK};letter-spacing:-0.2px;">${html}</h1>`;
const h2 = (html: string) => `<h2 style="margin:0 0 12px;font-family:${FONT};font-size:16px;line-height:22px;font-weight:800;color:${INK};">${html}</h2>`;
const section = (html: string, top = true) => `<tr><td class="pad" style="padding:${top ? "22px" : "0"} 32px 22px;${top ? `border-top:1px solid ${LINE};` : ""}">${html}</td></tr>`;
const table = (rows: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`;

/** Lignes d'articles avec photo, quantité et prix. */
function itemsBlock(store: Store, order: Order) {
  const rows = order.items
    .map((it) => {
      const img = emailImage(store, it.image, 160);
      return `<tr>
  <td width="76" valign="top" style="padding:10px 14px 10px 0;border-bottom:1px solid ${LINE};">
    ${img ? `<img src="${img}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;border:1px solid ${LINE};border-radius:10px;background:#FFFFFF;object-fit:contain;">` : `<div style="width:64px;height:64px;border-radius:10px;background:${SOFT};"></div>`}
  </td>
  <td valign="middle" style="padding:10px 0;border-bottom:1px solid ${LINE};font-family:${FONT};">
    <a href="${siteUrl(store)}/produit/${esc(it.slug)}" target="_blank" style="font-size:14.5px;line-height:20px;font-weight:700;color:${INK};text-decoration:none;">${esc(it.name)}</a>
    <div style="margin-top:3px;font-size:13px;line-height:18px;color:${MUTED};">Quantité : ${it.qty} × ${esc(formatPrice(it.unitPrice))}</div>
  </td>
  <td valign="middle" align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid ${LINE};font-family:${FONT};font-size:14.5px;font-weight:700;color:${INK};white-space:nowrap;">${esc(formatPrice(it.unitPrice * it.qty))}</td>
</tr>`;
    })
    .join("");
  return table(rows);
}

function totalsBlock(store: Store, order: Order) {
  const accent = store.theme.accent || "#1565C0";
  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;font-family:${FONT};font-size:${strong ? "16px" : "14px"};line-height:21px;color:${strong ? INK : MUTED};font-weight:${strong ? 800 : 400};">${label}</td>
<td align="right" style="padding:4px 0;font-family:${FONT};font-size:${strong ? "18px" : "14px"};line-height:21px;color:${strong ? accent : INK};font-weight:${strong ? 800 : 600};white-space:nowrap;">${value}</td></tr>`;
  const pickup = isPickup(order);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;">
${line("Sous-total", esc(formatPrice(order.subtotal)))}
${line(pickup ? "Retrait en magasin" : `Livraison <span style="color:#8A93A3;">(${esc(order.zoneName)})</span>`, order.shipping > 0 ? esc(formatPrice(order.shipping)) : "Gratuit")}
${order.discount > 0 ? line(`Réduction${order.promoCode ? ` <span style="color:#8A93A3;">(${esc(order.promoCode)})</span>` : ""}`, `− ${esc(formatPrice(order.discount))}`) : ""}
<tr><td colspan="2" style="padding:6px 0 0;"><div style="border-top:1px solid ${LINE};font-size:0;line-height:0;">&nbsp;</div></td></tr>
${line("Total à payer", esc(formatPrice(order.total)), true)}
</table>`;
}

/** Bloc « Livraison / Paiement » côte à côte (empilé sur mobile). */
function deliveryBlock(store: Store, order: Order) {
  const pickup = isPickup(order);
  const where = pickup
    ? `<strong>Retrait au magasin</strong><br>${esc(store.identity.name)}${store.contact.address ? `<br>${esc(store.contact.address)}` : ""}`
    : `<strong>${esc(order.customerName)}</strong><br>${esc(order.address)}<br>${esc(order.city)}<br><span style="color:${MUTED};">${esc(order.zoneName)}</span>`;
  const pay = pickup ? `<strong>Paiement au retrait</strong><br>En espèces, au magasin.` : `<strong>Paiement à la livraison</strong><br>En espèces, à la réception du colis.`;
  const cell = (title: string, html: string) =>
    `<td class="col" width="50%" valign="top" style="padding:0 8px 12px 0;"><div style="background:${SOFT};border-radius:12px;padding:14px 16px;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};">
<div style="font-size:11.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:${MUTED};margin-bottom:6px;">${title}</div>${html}</div></td>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cell(pickup ? "Retrait" : "Livraison", where)}${cell("Paiement", pay)}</tr></table>`;
}

const recapText = (order: Order) =>
  [
    ...order.items.map((i) => `- ${i.qty} × ${i.name} : ${formatPrice(i.unitPrice * i.qty)}`),
    `Sous-total : ${formatPrice(order.subtotal)}`,
    `${isPickup(order) ? "Retrait en magasin" : `Livraison (${order.zoneName})`} : ${order.shipping > 0 ? formatPrice(order.shipping) : "gratuit"}`,
    ...(order.discount > 0 ? [`Réduction${order.promoCode ? ` (${order.promoCode})` : ""} : -${formatPrice(order.discount)}`] : []),
    `TOTAL : ${formatPrice(order.total)}`,
  ].join("\n");

/* ─────────────────────────── 1. Bienvenue (création de compte) ─────────────────────────── */

export function welcomeEmail(store: Store, c: { name: string; email: string }): Email {
  const site = siteUrl(store);
  const accent = store.theme.accent || "#1565C0";
  const first = c.name.trim().split(/\s+/)[0] || c.name;
  const perks = [
    ["Commande rapide", "Vos coordonnées sont pré-remplies à chaque commande."],
    ["Suivi de vos commandes", "Retrouvez l'historique et l'état de vos commandes dans votre compte."],
    ["Paiement à la livraison", "Vous payez en espèces à la réception, partout au Maroc."],
  ];
  const body = table(`
${section(`
  ${h1(`Bienvenue chez ${esc(store.identity.name)}, ${esc(first)} !`)}
  ${p(`Votre compte client est créé. Merci de votre confiance&nbsp;!`)}
  ${p(`Pour vous connecter, utilisez votre adresse e-mail <strong style="word-break:break-all;">${esc(c.email)}</strong> et le mot de passe choisi à l'inscription.`, `color:${MUTED};`)}
`, false).replace("padding:0 32px 22px", "padding:30px 32px 10px")}
${section(table(perks.map(([t, d]) => `<tr><td width="34" valign="top" style="padding:0 0 14px;"><div style="width:24px;height:24px;border-radius:12px;background:${accent};color:#FFFFFF;font-family:${FONT};font-size:14px;line-height:24px;text-align:center;font-weight:800;">&#10003;</div></td>
<td valign="top" style="padding:1px 0 14px;font-family:${FONT};font-size:14.5px;line-height:21px;color:${INK};"><strong>${t}</strong><br><span style="color:${MUTED};">${d}</span></td></tr>`).join("")))}
${section(`${button(`${site}/boutique`, "Découvrir le catalogue", accent)}
  <p style="margin:16px 0 0;text-align:center;font-family:${FONT};font-size:13.5px;line-height:20px;"><a href="${site}/compte" target="_blank" style="color:${accent};font-weight:600;text-decoration:none;">Accéder à mon compte</a></p>`)}
`);
  return {
    subject: `Bienvenue chez ${store.identity.name}, votre compte est créé`,
    html: layout(store, {
      preheader: `Votre compte ${store.identity.name} est prêt : commandez plus vite et suivez vos commandes.`,
      body,
      footerNote: "Vous recevez cet e-mail car un compte client vient d'être créé avec cette adresse.",
    }),
    text: [
      `Bienvenue chez ${store.identity.name}, ${first} !`,
      "",
      "Votre compte client est créé. Merci de votre confiance !",
      `Connexion : votre e-mail ${c.email} et le mot de passe choisi à l'inscription.`,
      "",
      `Catalogue : ${site}/boutique`,
      `Mon compte : ${site}/compte`,
      "",
      `${store.identity.name} — ${store.contact.address ?? ""} — ${store.contact.phone ?? ""}`,
    ].join("\n"),
  };
}

/* ─────────────────────────── 2. Confirmation de commande (client) ─────────────────────────── */

export function orderCustomerEmail(store: Store, order: Order): Email {
  const site = siteUrl(store);
  const accent = store.theme.accent || "#1565C0";
  const pickup = isPickup(order);
  const first = order.customerName.trim().split(/\s+/)[0] || order.customerName;
  const followUrl = `${site}/commande/confirmation/${order.publicToken}`;
  const wa = store.contact.whatsapp ? whatsappUrl(store.contact.whatsapp, `Bonjour, je viens de passer la commande ${order.number} sur ${store.identity.name}.`) : "";
  const steps = [
    ["Appel de confirmation", `Nous vous appelons au <strong style="white-space:nowrap;">${esc(fmtPhone(order.phone))}</strong> pour valider la commande.`],
    pickup ? ["Préparation", "Votre commande est préparée au magasin, nous vous prévenons quand elle est prête."] : ["Expédition", `Votre colis part vers ${esc(order.city)} une fois la commande confirmée.`],
    pickup ? ["Retrait et paiement", `Vous payez <strong>${esc(formatPrice(order.total))}</strong> en espèces au magasin.`] : ["Livraison et paiement", `Vous payez <strong>${esc(formatPrice(order.total))}</strong> en espèces au livreur.`],
  ];
  const body = table(`
${section(`
  <div style="margin:0 0 14px;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#E8F6EE;color:#0D7A3E;font-family:${FONT};font-size:12.5px;font-weight:800;">&#10003;&nbsp; Commande enregistrée</span></div>
  ${h1(`Merci ${esc(first)}, votre commande est bien reçue&nbsp;!`)}
  ${p(`Commande <strong style="white-space:nowrap;">${esc(order.number)}</strong> du ${esc(formatDate(order.createdAt))}.`, `color:${MUTED};margin-bottom:0;`)}
`, false).replace("padding:0 32px 22px", "padding:30px 32px 22px")}
${section(`${h2("Et maintenant ?")}${table(
    steps
      .map(
        ([t, d], i) => `<tr><td width="38" valign="top" style="padding:0 0 14px;"><div style="width:26px;height:26px;border-radius:13px;background:${accent};color:#FFFFFF;font-family:${FONT};font-size:13px;line-height:26px;text-align:center;font-weight:800;">${i + 1}</div></td>
<td valign="top" style="padding:2px 0 14px;font-family:${FONT};font-size:14.5px;line-height:21px;color:${INK};"><strong>${t}</strong><br><span style="color:${MUTED};">${d}</span></td></tr>`,
      )
      .join(""),
  )}`)}
${section(`${h2(`Vos articles (${order.items.reduce((a, i) => a + i.qty, 0)})`)}${itemsBlock(store, order)}${totalsBlock(store, order)}`)}
${section(deliveryBlock(store, order))}
${order.note ? section(`${h2("Votre note")}${p(esc(order.note).replace(/\n/g, "<br>"), `color:${MUTED};margin:0;`)}`) : ""}
${section(`${button(followUrl, "Voir ma commande", accent)}
${wa ? `<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>${button(wa, "Une question ? Écrivez-nous sur WhatsApp", "#0D7A3E")}` : ""}`)}
`);
  return {
    subject: `Commande ${order.number} confirmée — ${store.identity.name}`,
    html: layout(store, {
      preheader: `Merci ! Commande ${order.number} : ${formatPrice(order.total)}, paiement ${pickup ? "au retrait" : "à la livraison"}. Nous vous appelons pour la confirmer.`,
      body,
      footerNote: "Vous recevez cet e-mail suite à votre commande sur notre site. Répondez simplement à cet e-mail pour nous écrire.",
    }),
    text: [
      `Merci ${first}, votre commande ${order.number} est bien reçue !`,
      formatDate(order.createdAt),
      "",
      recapText(order),
      "",
      pickup ? `Retrait au magasin : ${store.contact.address ?? ""}` : `Livraison : ${order.address}, ${order.city} (${order.zoneName})`,
      pickup ? "Paiement en espèces au magasin." : "Paiement en espèces à la livraison.",
      "",
      `Nous vous appelons au ${order.phone} pour confirmer la commande.`,
      `Voir ma commande : ${followUrl}`,
      ...(wa ? [`WhatsApp : ${wa}`] : []),
    ].join("\n"),
  };
}

/* ─────────────────────────── 3. Nouvelle commande (magasin) ─────────────────────────── */

export function orderShopEmail(store: Store, order: Order): Email {
  const site = siteUrl(store);
  const accent = store.theme.accent || "#1565C0";
  const pickup = isPickup(order);
  const phoneDigits = order.phone.replace(/\D/g, "");
  const waClient = phoneDigits ? `https://wa.me/212${phoneDigits.replace(/^0/, "")}?text=${encodeURIComponent(`Bonjour ${order.customerName}, ici ${store.identity.name}. Nous avons bien reçu votre commande ${order.number} (${formatPrice(order.total)}). Pouvez-vous nous la confirmer ?`)}` : "";
  const count = order.items.reduce((a, i) => a + i.qty, 0);
  const info = (label: string, html: string) =>
    `<tr><td width="110" valign="top" style="padding:6px 10px 6px 0;font-family:${FONT};font-size:13px;line-height:20px;color:${MUTED};">${label}</td><td valign="top" style="padding:6px 0;font-family:${FONT};font-size:14.5px;line-height:20px;color:${INK};">${html}</td></tr>`;
  const body = table(`
${section(`
  <div style="margin:0 0 12px;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${accent};color:#FFFFFF;font-family:${FONT};font-size:12.5px;font-weight:800;">Nouvelle commande</span></div>
  ${h1(`${esc(order.number)} — ${esc(formatPrice(order.total))}`)}
  ${p(`${count} article${count > 1 ? "s" : ""} · ${pickup ? "Retrait en magasin" : `Livraison ${esc(order.zoneName)}`} · ${esc(formatDate(order.createdAt))}`, `color:${MUTED};margin:0;`)}
`, false).replace("padding:0 32px 22px", "padding:30px 32px 22px")}
${section(`${h2("Client")}${table(`
  ${info("Nom", `<strong>${esc(order.customerName)}</strong>`)}
  ${info("Téléphone", `<a href="tel:${esc(order.phone.replace(/[^\d+]/g, ""))}" style="color:${accent};font-weight:700;text-decoration:none;white-space:nowrap;">${esc(fmtPhone(order.phone))}</a>`)}
  ${order.email ? info("E-mail", `<a href="mailto:${esc(order.email)}" style="color:${accent};text-decoration:none;">${esc(order.email)}</a>`) : ""}
  ${info(pickup ? "Retrait" : "Adresse", pickup ? "Au magasin" : `${esc(order.address)}<br>${esc(order.city)}`)}
  ${order.note ? info("Note", `<span style="color:#7A5200;">${esc(order.note).replace(/\n/g, "<br>")}</span>`) : ""}
`)}
${waClient ? `<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>${button(waClient, "Confirmer avec le client sur WhatsApp", "#0D7A3E")}` : ""}`)}
${section(`${h2("Articles commandés")}${itemsBlock(store, order)}${totalsBlock(store, order)}`)}
${section(`${button(`${site}/admin/commandes/${order.id}`, "Ouvrir la commande dans l'admin", INK)}
  <p style="margin:14px 0 0;text-align:center;font-family:${FONT};font-size:12.5px;line-height:18px;color:${MUTED};">Paiement ${pickup ? "au retrait, en espèces" : "à la livraison, en espèces"}. Pensez à appeler le client pour confirmer.</p>`)}
`);
  return {
    subject: `Nouvelle commande ${order.number} — ${formatPrice(order.total)} — ${order.customerName}`,
    html: layout(store, {
      preheader: `${order.customerName} (${order.phone}) · ${count} article${count > 1 ? "s" : ""} · ${formatPrice(order.total)} · ${pickup ? "retrait" : order.city}`,
      body,
      footerNote: "Alerte automatique envoyée à chaque nouvelle commande (Paramètres → Commandes en ligne).",
      contact: false,
    }),
    text: [
      `Nouvelle commande ${order.number} — ${formatPrice(order.total)}`,
      formatDate(order.createdAt),
      "",
      `Client : ${order.customerName}`,
      `Téléphone : ${order.phone}`,
      ...(order.email ? [`E-mail : ${order.email}`] : []),
      pickup ? "Retrait au magasin" : `Adresse : ${order.address}, ${order.city} (${order.zoneName})`,
      ...(order.note ? [`Note : ${order.note}`] : []),
      "",
      recapText(order),
      "",
      `Admin : ${site}/admin/commandes/${order.id}`,
    ].join("\n"),
  };
}


/* ═══════════════════════ Modèles Resend (Resend → Templates) ═══════════════════════
 * Mêmes e-mails, enregistrés dans Resend avec des variables {{{NOM}}}.
 * Resend ne sait pas répéter une ligne : 5 emplacements d'articles, masqués quand ils sont vides,
 * et une ligne « + N autres articles » au-delà. Les valeurs sont échappées ici (les triples accolades
 * insèrent le texte tel quel).
 */

export const MAX_TEMPLATE_ITEMS = 5;
const V = (k: string) => `{{{${k}}}}`;
const SHOW = "table-row";
const HIDE = "none;mso-hide:all";

function slotRows(store: Store) {
  const rows = Array.from({ length: MAX_TEMPLATE_ITEMS }, (_, i) => {
    const n = i + 1;
    return `<tr style="display:${V(`ARTICLE${n}_AFFICHAGE`)};">
  <td width="76" valign="top" style="padding:10px 14px 10px 0;border-bottom:1px solid ${LINE};">
    <img src="${V(`ARTICLE${n}_IMAGE`)}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;border:1px solid ${LINE};border-radius:10px;background:#FFFFFF;">
  </td>
  <td valign="middle" style="padding:10px 0;border-bottom:1px solid ${LINE};font-family:${FONT};">
    <div style="font-size:14.5px;line-height:20px;font-weight:700;color:${INK};">${V(`ARTICLE${n}_NOM`)}</div>
    <div style="margin-top:3px;font-size:13px;line-height:18px;color:${MUTED};">${V(`ARTICLE${n}_DETAIL`)}</div>
  </td>
  <td valign="middle" align="right" style="padding:10px 0 10px 12px;border-bottom:1px solid ${LINE};font-family:${FONT};font-size:14.5px;font-weight:700;color:${INK};white-space:nowrap;">${V(`ARTICLE${n}_TOTAL`)}</td>
</tr>`;
  }).join("");
  const more = `<tr style="display:${V("AUTRES_AFFICHAGE")};"><td colspan="3" style="padding:10px 0;border-bottom:1px solid ${LINE};font-family:${FONT};font-size:13.5px;line-height:19px;color:${MUTED};font-weight:600;">${V("AUTRES_ARTICLES")}</td></tr>`;
  void store;
  return table(rows + more);
}

function slotTotals(store: Store) {
  const accent = store.theme.accent || "#1565C0";
  const line = (label: string, value: string, strong = false, display = "") =>
    `<tr${display ? ` style="display:${display};"` : ""}><td style="padding:4px 0;font-family:${FONT};font-size:${strong ? "16px" : "14px"};line-height:21px;color:${strong ? INK : MUTED};font-weight:${strong ? 800 : 400};">${label}</td>
<td align="right" style="padding:4px 0;font-family:${FONT};font-size:${strong ? "18px" : "14px"};line-height:21px;color:${strong ? accent : INK};font-weight:${strong ? 800 : 600};white-space:nowrap;">${value}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;">
${line("Sous-total", V("SOUS_TOTAL"))}
${line(V("LIVRAISON_LIBELLE"), V("LIVRAISON_MONTANT"))}
${line(V("REDUCTION_LIBELLE"), V("REDUCTION_MONTANT"), false, V("REDUCTION_AFFICHAGE"))}
<tr><td colspan="2" style="padding:6px 0 0;"><div style="border-top:1px solid ${LINE};font-size:0;line-height:0;">&nbsp;</div></td></tr>
${line("Total à payer", V("TOTAL"), true)}
</table>`;
}

export type ResendTemplate = { key: "bienvenue" | "commande-client" | "commande-magasin"; name: string; subject: string; html: string; variables: string[] };

/** Les 3 modèles à enregistrer dans Resend (HTML avec variables). */
export function resendTemplates(store: Store): ResendTemplate[] {
  const site = siteUrl(store);
  const accent = store.theme.accent || "#1565C0";
  const shopName = esc(store.identity.name);

  // 1. Bienvenue : le modèle du site, avec le prénom et le téléphone en variables
  const welcome = welcomeEmail(store, { name: V("PRENOM"), email: V("ADRESSE_EMAIL") });

  // 2. Confirmation de commande (client)
  const customerBody = table(`
${section(`
  <div style="margin:0 0 14px;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#E8F6EE;color:#0D7A3E;font-family:${FONT};font-size:12.5px;font-weight:800;">&#10003;&nbsp; Commande enregistrée</span></div>
  ${h1(`Merci ${V("PRENOM")}, votre commande est bien reçue&nbsp;!`)}
  ${p(`Commande <strong style="white-space:nowrap;">${V("NUMERO")}</strong> du ${V("DATE")}.`, `color:${MUTED};margin-bottom:0;`)}
`, false).replace("padding:0 32px 22px", "padding:30px 32px 22px")}
${section(`${h2("Et maintenant ?")}${table(
    [
      ["Appel de confirmation", `Nous vous appelons au <strong style="white-space:nowrap;">${V("TELEPHONE")}</strong> pour valider la commande.`],
      [V("ETAPE2_TITRE"), V("ETAPE2_TEXTE")],
      [V("ETAPE3_TITRE"), V("ETAPE3_TEXTE")],
    ]
      .map(
        ([t, d], i) => `<tr><td width="38" valign="top" style="padding:0 0 14px;"><div style="width:26px;height:26px;border-radius:13px;background:${accent};color:#FFFFFF;font-family:${FONT};font-size:13px;line-height:26px;text-align:center;font-weight:800;">${i + 1}</div></td>
<td valign="top" style="padding:2px 0 14px;font-family:${FONT};font-size:14.5px;line-height:21px;color:${INK};"><strong>${t}</strong><br><span style="color:${MUTED};">${d}</span></td></tr>`,
      )
      .join(""),
  )}`)}
${section(`${h2("Vos articles")}${slotRows(store)}${slotTotals(store)}`)}
${section(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="col" width="50%" valign="top" style="padding:0 8px 12px 0;"><div style="background:${SOFT};border-radius:12px;padding:14px 16px;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};"><div style="font-size:11.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:${MUTED};margin-bottom:6px;">${V("LIVRAISON_TITRE")}</div>${V("LIVRAISON_ADRESSE")}</div></td>
<td class="col" width="50%" valign="top" style="padding:0 8px 12px 0;"><div style="background:${SOFT};border-radius:12px;padding:14px 16px;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};"><div style="font-size:11.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:${MUTED};margin-bottom:6px;">Paiement</div><strong>${V("PAIEMENT_TITRE")}</strong><br>${V("PAIEMENT_TEXTE")}</div></td>
</tr></table>`)}
${section(`${button(V("LIEN_COMMANDE"), "Voir ma commande", accent)}
<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>${button(V("LIEN_WHATSAPP"), "Une question ? Écrivez-nous sur WhatsApp", "#0D7A3E")}`)}
`);
  const customer = layout(store, {
    preheader: `Merci ! Commande ${V("NUMERO")} : ${V("TOTAL")}. Nous vous appelons pour la confirmer.`,
    body: customerBody,
    footerNote: "Vous recevez cet e-mail suite à votre commande sur notre site. Répondez simplement à cet e-mail pour nous écrire.",
  });

  // 3. Nouvelle commande (magasin)
  const info = (label: string, html: string) =>
    `<tr><td width="110" valign="top" style="padding:6px 10px 6px 0;font-family:${FONT};font-size:13px;line-height:20px;color:${MUTED};">${label}</td><td valign="top" style="padding:6px 0;font-family:${FONT};font-size:14.5px;line-height:20px;color:${INK};">${html}</td></tr>`;
  const shopBody = table(`
${section(`
  <div style="margin:0 0 12px;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${accent};color:#FFFFFF;font-family:${FONT};font-size:12.5px;font-weight:800;">Nouvelle commande</span></div>
  ${h1(`${V("NUMERO")} — ${V("TOTAL")}`)}
  ${p(V("RESUME"), `color:${MUTED};margin:0;`)}
`, false).replace("padding:0 32px 22px", "padding:30px 32px 22px")}
${section(`${h2("Client")}${table(`
  ${info("Nom", `<strong>${V("CLIENT_NOM")}</strong>`)}
  ${info("Téléphone", `<a href="tel:${V("CLIENT_TEL_LIEN")}" style="color:${accent};font-weight:700;text-decoration:none;white-space:nowrap;">${V("CLIENT_TEL")}</a>`)}
  ${info("E-mail", V("CLIENT_EMAIL"))}
  ${info(V("ADRESSE_LIBELLE"), V("ADRESSE"))}
  ${info("Note", `<span style="color:#7A5200;">${V("NOTE")}</span>`)}
`)}
<div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div>${button(V("LIEN_WHATSAPP_CLIENT"), "Confirmer avec le client sur WhatsApp", "#0D7A3E")}`)}
${section(`${h2("Articles commandés")}${slotRows(store)}${slotTotals(store)}`)}
${section(`${button(V("LIEN_ADMIN"), "Ouvrir la commande dans l'admin", INK)}
  <p style="margin:14px 0 0;text-align:center;font-family:${FONT};font-size:12.5px;line-height:18px;color:${MUTED};">${V("PAIEMENT_TEXTE")} Pensez à appeler le client pour confirmer.</p>`)}
`);
  const shop = layout(store, {
    preheader: `${V("CLIENT_NOM")} · ${V("RESUME")}`,
    body: shopBody,
    footerNote: "Alerte automatique envoyée à chaque nouvelle commande (Paramètres → Commandes en ligne).",
    contact: false,
  });

  const vars = (html: string) => [...new Set([...html.matchAll(/\{\{\{([A-Z0-9_]+)\}\}\}/g)].map((m) => m[1]))];
  void site;
  return [
    { key: "bienvenue", name: `${store.identity.name} — Bienvenue (création de compte)`, subject: `Bienvenue chez ${store.identity.name}, votre compte est créé`, html: welcome.html, variables: vars(welcome.html) },
    { key: "commande-client", name: `${store.identity.name} — Confirmation de commande (client)`, subject: `Commande {{{NUMERO}}} confirmée — ${store.identity.name}`, html: customer, variables: vars(customer) },
    { key: "commande-magasin", name: `${store.identity.name} — Nouvelle commande (magasin)`, subject: `Nouvelle commande {{{NUMERO}}} — {{{TOTAL}}} — {{{CLIENT_NOM}}}`, html: shop, variables: vars(shop) },
  ].map((t) => ({ ...t, name: t.name.replace(shopName, store.identity.name) })) as ResendTemplate[];
}

/** Valeurs des emplacements d'articles et des totaux (communes aux deux modèles de commande). */
function orderSlotVariables(store: Store, order: Order): Record<string, string> {
  const out: Record<string, string> = {};
  const pickup = isPickup(order);
  for (let i = 0; i < MAX_TEMPLATE_ITEMS; i++) {
    const it = order.items[i];
    const n = i + 1;
    out[`ARTICLE${n}_AFFICHAGE`] = it ? SHOW : HIDE;
    out[`ARTICLE${n}_IMAGE`] = esc(it ? emailImage(store, it.image, 160) || logoUrl(store) : logoUrl(store));
    out[`ARTICLE${n}_NOM`] = it ? esc(it.name) : "-";
    out[`ARTICLE${n}_DETAIL`] = it ? esc(`Quantité : ${it.qty} × ${formatPrice(it.unitPrice)}`) : "-";
    out[`ARTICLE${n}_TOTAL`] = it ? esc(formatPrice(it.unitPrice * it.qty)) : "-";
  }
  const extra = order.items.slice(MAX_TEMPLATE_ITEMS);
  const extraQty = extra.reduce((a, i) => a + i.qty, 0);
  out.AUTRES_AFFICHAGE = extra.length ? SHOW : HIDE;
  out.AUTRES_ARTICLES = extra.length ? esc(`+ ${extraQty} autre${extraQty > 1 ? "s" : ""} article${extraQty > 1 ? "s" : ""} : ${extra.map((i) => `${i.qty} × ${i.name}`).join(", ")}`) : "-";
  out.SOUS_TOTAL = esc(formatPrice(order.subtotal));
  out.LIVRAISON_LIBELLE = esc(pickup ? "Retrait en magasin" : `Livraison (${order.zoneName})`);
  out.LIVRAISON_MONTANT = order.shipping > 0 ? esc(formatPrice(order.shipping)) : "Gratuit";
  out.REDUCTION_AFFICHAGE = order.discount > 0 ? SHOW : HIDE;
  out.REDUCTION_LIBELLE = esc(`Réduction${order.promoCode ? ` (${order.promoCode})` : ""}`);
  out.REDUCTION_MONTANT = order.discount > 0 ? esc(`− ${formatPrice(order.discount)}`) : "-";
  out.TOTAL = esc(formatPrice(order.total));
  return out;
}

export function welcomeVariables(c: { name: string; email: string }): Record<string, string> {
  return { PRENOM: esc(c.name.trim().split(/\s+/)[0] || c.name), ADRESSE_EMAIL: esc(c.email) };
}

export function orderCustomerVariables(store: Store, order: Order): Record<string, string> {
  const site = siteUrl(store);
  const pickup = isPickup(order);
  const total = formatPrice(order.total);
  return {
    ...orderSlotVariables(store, order),
    PRENOM: esc(order.customerName.trim().split(/\s+/)[0] || order.customerName),
    NUMERO: esc(order.number),
    DATE: esc(formatDate(order.createdAt)),
    TELEPHONE: esc(fmtPhone(order.phone)),
    ETAPE2_TITRE: pickup ? "Préparation" : "Expédition",
    ETAPE2_TEXTE: esc(pickup ? "Votre commande est préparée au magasin, nous vous prévenons quand elle est prête." : `Votre colis part vers ${order.city} une fois la commande confirmée.`),
    ETAPE3_TITRE: pickup ? "Retrait et paiement" : "Livraison et paiement",
    ETAPE3_TEXTE: esc(pickup ? `Vous payez ${total} en espèces au magasin.` : `Vous payez ${total} en espèces au livreur.`),
    LIVRAISON_TITRE: pickup ? "Retrait" : "Livraison",
    LIVRAISON_ADRESSE: esc(pickup ? `Au magasin ${store.identity.name}${store.contact.address ? `, ${store.contact.address}` : ""}` : `${order.customerName}, ${order.address}, ${order.city}`),
    PAIEMENT_TITRE: pickup ? "Paiement au retrait" : "Paiement à la livraison",
    PAIEMENT_TEXTE: pickup ? "En espèces, au magasin." : "En espèces, à la réception du colis.",
    LIEN_COMMANDE: esc(`${site}/commande/confirmation/${order.publicToken}`),
    LIEN_WHATSAPP: esc(store.contact.whatsapp ? whatsappUrl(store.contact.whatsapp, `Bonjour, je viens de passer la commande ${order.number} sur ${store.identity.name}.`) : site),
  };
}

export function orderShopVariables(store: Store, order: Order): Record<string, string> {
  const site = siteUrl(store);
  const pickup = isPickup(order);
  const count = order.items.reduce((a, i) => a + i.qty, 0);
  const digits = order.phone.replace(/\D/g, "");
  return {
    ...orderSlotVariables(store, order),
    NUMERO: esc(order.number),
    RESUME: esc(`${count} article${count > 1 ? "s" : ""} · ${pickup ? "Retrait en magasin" : `Livraison ${order.zoneName}`} · ${formatDate(order.createdAt)}`),
    CLIENT_NOM: esc(order.customerName),
    CLIENT_TEL: esc(fmtPhone(order.phone)),
    CLIENT_TEL_LIEN: esc(order.phone.replace(/[^\d+]/g, "")),
    CLIENT_EMAIL: esc(order.email || "Non renseigné"),
    ADRESSE_LIBELLE: pickup ? "Retrait" : "Adresse",
    ADRESSE: pickup ? "Au magasin" : esc(`${order.address}, ${order.city}`),
    NOTE: order.note ? esc(order.note.replace(/\s*\n\s*/g, " / ")) : "Aucune",
    LIEN_WHATSAPP_CLIENT: esc(
      digits
        ? `https://wa.me/212${digits.replace(/^0/, "")}?text=${encodeURIComponent(`Bonjour ${order.customerName}, ici ${store.identity.name}. Nous avons bien reçu votre commande ${order.number} (${formatPrice(order.total)}). Pouvez-vous nous la confirmer ?`)}`
        : site,
    ),
    LIEN_ADMIN: esc(`${site}/admin/commandes/${order.id}`),
    PAIEMENT_TEXTE: pickup ? "Paiement au retrait, en espèces." : "Paiement à la livraison, en espèces.",
  };
}
