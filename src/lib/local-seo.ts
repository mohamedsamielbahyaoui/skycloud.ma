/**
 * Référencement local : fiche « magasin » lue par Google (données structurées schema.org) et
 * petites aides de format. Google s'en sert pour relier le site à la fiche Google Maps et pour
 * les recherches du type « magasin informatique Tamesna ».
 */

/** « Magasin 11, Amal 1 phase 3, Imm. 9, Tamesna 12150 » → rue, ville et code postal séparés. */
export function parseAddress(address: string): { street: string; city: string; postalCode: string } {
  const a = address.trim();
  const m = a.match(/^(.*),\s*([^,]+?)\s+(\d{5})$/);
  if (m) return { street: m[1].trim(), city: m[2].trim(), postalCode: m[3] };
  return { street: a, city: "", postalCode: "" };
}

/** Numéro au format international (« +212 6 72 49 22 86 »), à partir du numéro affiché ou du WhatsApp. */
export function intlPhone(phone: string, whatsapp = ""): string {
  const local = phone.replace(/\D/g, "");
  if (/^0\d{9}$/.test(local)) return `+212 ${local[1]} ${local.slice(2).replace(/(\d{2})(?=\d)/g, "$1 ")}`.trim();
  if (/^212\d{9}$/.test(local)) return intlPhone(`0${local.slice(3)}`);
  const wa = whatsapp.replace(/\D/g, "");
  if (/^212\d{9}$/.test(wa)) return intlPhone(`0${wa.slice(3)}`);
  return phone.trim();
}

const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_INDEX: Record<string, number> = { lundi: 0, mardi: 1, mercredi: 2, jeudi: 3, vendredi: 4, samedi: 5, dimanche: 6 };

/** « Lundi – Samedi » / « Tous les jours » / « Vendredi » → jours de la semaine (schema.org), ou [] si illisible. */
function daysOf(label: string): string[] {
  const l = label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  if (/tous les jours|7j\/7|7 ?jours/.test(l)) return [...WEEK];
  const parts = l.split(/\s*[–—-]\s*|\s+au\s+/).map((x) => DAY_INDEX[x.trim()]);
  if (parts.length === 1 && parts[0] !== undefined) return [WEEK[parts[0]]];
  if (parts.length === 2 && parts[0] !== undefined && parts[1] !== undefined) {
    const out: string[] = [];
    for (let i = parts[0]; ; i = (i + 1) % 7) {
      out.push(WEEK[i]);
      if (i === parts[1] || out.length === 7) break;
    }
    return out;
  }
  return [];
}

/** « 08h00 – 22h00 » → { opens: "08:00", closes: "22:00" }, ou null (« Fermé », texte libre…). */
function timesOf(label: string): { opens: string; closes: string } | null {
  const m = label.match(/(\d{1,2})\s*[h:]\s*(\d{2})?\s*[–—-]\s*(\d{1,2})\s*[h:]\s*(\d{2})?/i);
  if (!m) return null;
  const hm = (h: string, mn?: string) => `${h.padStart(2, "0")}:${mn ?? "00"}`;
  return { opens: hm(m[1], m[2]), closes: hm(m[3], m[4]) };
}

/** Horaires affichés sur le site → horaires lus par Google (ligne illisible ou « Fermé » : ignorée). */
export function openingHoursLd(hours: { days: string; time: string }[] = []) {
  const specs = hours.flatMap((h) => {
    const days = daysOf(h.days);
    const times = timesOf(h.time);
    return days.length && times ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: days, ...times }] : [];
  });
  return specs.length ? specs : undefined;
}

type StoreForLd = {
  domain: string;
  identity: { name: string; logoLight?: string | null };
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    mapsUrl: string;
    mapsQuery: string;
    social?: Partial<Record<string, string>>;
    hours?: { days: string; time: string }[];
  };
  commerce: { cashOnDelivery: boolean };
  seo: { areaServed?: string[] };
};

/** Fiche magasin (ElectronicsStore) : adresse détaillée, position, téléphone, zones servies, liens officiels. */
export function storeJsonLd(store: StoreForLd) {
  const url = `https://${store.domain}`;
  const { contact } = store;
  const [lat, lng] = contact.mapsQuery.split(",").map(Number);
  const addr = contact.address ? parseAddress(contact.address) : null;
  const sameAs = [contact.mapsUrl, ...Object.values(contact.social ?? {})].filter((x): x is string => !!x);
  const areas = store.seo.areaServed ?? [];
  return {
    "@context": "https://schema.org",
    "@type": "ElectronicsStore",
    "@id": `${url}/#magasin`,
    name: store.identity.name,
    url,
    telephone: contact.phone ? intlPhone(contact.phone, contact.whatsapp) : undefined,
    email: contact.email || undefined,
    image: store.identity.logoLight ? `${url}${store.identity.logoLight}` : undefined,
    address: addr
      ? {
          "@type": "PostalAddress",
          streetAddress: addr.street,
          addressLocality: addr.city || undefined,
          postalCode: addr.postalCode || undefined,
          addressCountry: "MA",
        }
      : undefined,
    geo: Number.isFinite(lat) && Number.isFinite(lng) ? { "@type": "GeoCoordinates", latitude: lat, longitude: lng } : undefined,
    hasMap: contact.mapsUrl || undefined,
    openingHoursSpecification: openingHoursLd(contact.hours),
    areaServed: areas.length ? areas.map((name) => ({ "@type": "City", name })) : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    currenciesAccepted: "MAD",
    paymentAccepted: store.commerce.cashOnDelivery ? "Cash" : undefined,
  };
}
