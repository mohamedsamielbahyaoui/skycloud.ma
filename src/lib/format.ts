import { storeConfig } from "@config/store.config";

const nf = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** 4199 → « 4 199 DH » */
export function formatPrice(value: number) {
  return `${nf.format(value)} ${storeConfig.currency}`;
}

/** Prix lisible, ou « Prix sur demande » quand le prix vaut 0. */
export function priceLabel(value: number) {
  return value > 0 ? formatPrice(value) : "Prix sur demande";
}

/** Lien WhatsApp. Sans numéro configuré (démo), WhatsApp laisse l'utilisateur choisir un contact. */
export function whatsappUrl(number: string, message: string) {
  const text = encodeURIComponent(message);
  return number ? `https://wa.me/${number}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function telLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function formatDate(iso: string, withTime = true) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Africa/Casablanca",
  }).format(new Date(iso));
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}
