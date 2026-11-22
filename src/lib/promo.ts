/** Codes de réduction : règles de calcul (pures) et lecture en base. */
import type { Query } from "./db";

export type PromoKind = "percent" | "fixed" | "shipping";
export type PromoCode = {
  code: string;
  kind: PromoKind;
  value: number; // % ou DH (0 pour la livraison offerte)
  minAmount: number; // panier minimum en DH (0 = sans minimum)
  startsOn: string | null; // AAAA-MM-JJ
  endsOn: string | null;
  maxUses: number | null;
  used: number;
  categories: string[]; // vide = tout le catalogue
  active: boolean;
  createdAt: string;
};

type Row = {
  code: string;
  kind: PromoKind;
  value: string | number;
  min_cents: number;
  starts_on: string | Date | null;
  ends_on: string | Date | null;
  max_uses: number | null;
  used: number;
  categories: string[] | null;
  active: boolean;
  created_at: string | Date;
};
const day = (d: string | Date | null) => (d == null ? null : typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10));
export const mapPromo = (r: Row): PromoCode => ({
  code: r.code,
  kind: r.kind,
  value: Number(r.value),
  minAmount: r.min_cents / 100,
  startsOn: day(r.starts_on),
  endsOn: day(r.ends_on),
  maxUses: r.max_uses,
  used: r.used,
  categories: r.categories ?? [],
  active: r.active,
  createdAt: new Date(r.created_at).toISOString(),
});

export async function listPromos(q: Query) {
  return (await q<Row>(`SELECT * FROM promo_codes ORDER BY created_at DESC`)).map(mapPromo);
}
export async function findPromo(q: Query, code: string) {
  const [r] = await q<Row>(`SELECT * FROM promo_codes WHERE code = $1`, [normalizeCode(code)]);
  return r ? mapPromo(r) : null;
}

export const normalizeCode = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

/** État d'un code aujourd'hui (pour l'admin et la commande). */
export function promoStatus(p: PromoCode, now = new Date()): "actif" | "programme" | "expire" | "epuise" | "desactive" {
  const today = now.toISOString().slice(0, 10);
  if (!p.active) return "desactive";
  if (p.maxUses != null && p.used >= p.maxUses) return "epuise";
  if (p.endsOn && today > p.endsOn) return "expire";
  if (p.startsOn && today < p.startsOn) return "programme";
  return "actif";
}

export const promoLabel = (p: Pick<PromoCode, "kind" | "value">) =>
  p.kind === "percent" ? `−${p.value} %` : p.kind === "fixed" ? `−${p.value} DH` : "Livraison offerte";

/**
 * Réduction applicable (en centimes). Les montants viennent de la base, jamais du navigateur.
 * lines : prix unitaires en centimes et rayon de chaque article.
 */
export function computeDiscount(p: PromoCode, lines: { cents: number; qty: number; category: string }[], shippingCents: number, now = new Date()) {
  const st = promoStatus(p, now);
  if (st !== "actif") {
    const why = { programme: "Ce code n'est pas encore valable.", expire: "Ce code a expiré.", epuise: "Ce code n'est plus disponible.", desactive: "Ce code n'est pas valable." }[st];
    return { ok: false as const, error: why };
  }
  const eligible = lines.filter((l) => !p.categories.length || p.categories.includes(l.category)).reduce((a, l) => a + l.cents * l.qty, 0);
  if (!eligible) return { ok: false as const, error: "Ce code ne s'applique à aucun produit de votre panier." };
  const min = Math.round(p.minAmount * 100);
  if (min && eligible < min) return { ok: false as const, error: `Ce code demande un panier d'au moins ${p.minAmount.toLocaleString("fr-FR")} DH.` };
  let cents = 0;
  if (p.kind === "percent") cents = Math.round((eligible * Math.min(90, p.value)) / 100);
  else if (p.kind === "fixed") cents = Math.min(eligible, Math.round(p.value * 100));
  else cents = shippingCents;
  return { ok: true as const, cents, label: promoLabel(p) };
}
