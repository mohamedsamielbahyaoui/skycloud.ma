"use server";

import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { clientIp } from "@/lib/client-ip";
import { getCustomer } from "@/lib/customer";
import { getDb } from "@/lib/db";
import { createOrder, OrderError } from "@/lib/orders";
import { getStore } from "@/lib/store";
import { checkoutSchema, fieldErrors } from "@/lib/validation";

export type CheckoutResult = { ok: true; token: string } | { ok: false; error: string; fields?: Record<string, string>; slug?: string };

/** Enregistre une commande. Tout est revérifié ici : le navigateur n'envoie que des identifiants et des quantités. */
export async function placeOrder(payload: unknown): Promise<CheckoutResult> {
  // Champ piège invisible : rempli uniquement par les robots
  if (payload && typeof payload === "object" && (payload as { website?: string }).website) {
    return { ok: false, error: "Commande refusée." };
  }
  const parsed = checkoutSchema.safeParse(payload);
  if (!parsed.success) {
    // Panier hors limites (quantités) : on donne directement la raison au client
    const items = parsed.error.issues.find((i) => i.path[0] === "items");
    return { ok: false, error: items?.message ?? "Vérifiez les champs signalés.", fields: fieldErrors(parsed.error) };
  }

  const store = await getStore();
  if (store.commerce.ordersOpen === false) return { ok: false, error: store.commerce.closedMessage || "Les commandes en ligne sont fermées pour le moment. Contactez-nous par téléphone ou WhatsApp." };
  if (!store.commerce.cashOnDelivery && !store.commerce.storePickup) return { ok: false, error: "La commande en ligne n'est pas disponible pour le moment." };
  // Limite les envois en rafale : 6 commandes par demi-heure et par connexion, 4 par téléphone et 4 par e-mail
  // (l'adresse e-mail reçoit une confirmation : on évite d'en faire envoyer en masse à un tiers)
  const db = await getDb();
  const h = await headers();
  const ip = clientIp(h);
  const maxIp = Number(process.env.ORDER_LIMIT_PER_IP) || 6;
  const maxPhone = Number(process.env.ORDER_LIMIT_PER_PHONE) || 4;
  // Sans adresse connue (développement local), seule la limite par téléphone s'applique
  const mail = parsed.data.email ? `order:mail:${parsed.data.email.toLowerCase()}` : "";
  const keys = [ip ? `order:ip:${ip}` : "", `order:tel:${parsed.data.phone}`, mail].filter(Boolean);
  const counts = await db.query<{ key: string; n: number }>(`SELECT key, count(*) AS n FROM login_attempts WHERE key IN (SELECT value FROM json_each($1)) AND at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes') GROUP BY key`, [keys]);
  const n = (k: string) => counts.find((c) => c.key === k)?.n ?? 0;
  if ((ip && n(`order:ip:${ip}`) >= maxIp) || n(`order:tel:${parsed.data.phone}`) >= maxPhone || (mail && n(mail) >= maxPhone)) return { ok: false, error: "Trop de commandes en peu de temps. Réessayez dans quelques minutes ou contactez le magasin." };
  try {
    const order = await createOrder(db, parsed.data, { zones: store.commerce.shippingZones, storePickup: store.commerce.storePickup, customerId: (await getCustomer())?.id ?? null });
    await db.query(`INSERT INTO login_attempts (key) SELECT value FROM json_each($1)`, [keys]);
    revalidateTag("catalog"); // les stocks ont changé
    // E-mails (client + magasin) : une seule fois par commande, même si le navigateur renvoie la validation
    const claimed = await db.query(`UPDATE orders SET emailed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1 AND emailed_at IS NULL RETURNING id`, [order.id]);
    if (claimed.length) {
      const { inBackground, sendOrderEmails } = await import("@/lib/email/send");
      await inBackground(sendOrderEmails(store, order));
    }
    return { ok: true, token: order.publicToken };
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.message, slug: e.slug };
    console.error("placeOrder", e);
    return { ok: false, error: "Une erreur est survenue. Votre commande n'a pas été enregistrée, merci de réessayer." };
  }
}

/** Aperçu de la réduction d'un code (aucune utilisation n'est comptée ici). */
export async function checkPromo(payload: { code: string; items: { slug: string; qty: number }[]; zoneId: string; mode: string }) {
  const { findPromo, computeDiscount } = await import("@/lib/promo");
  const { effectivePrice, getCatalog } = await import("@/lib/catalog");
  const { shippingFee } = await import("@/lib/shipping");
  const code = String(payload?.code ?? "").trim();
  if (!code) return { ok: false as const, error: "Saisissez un code." };
  const db = await getDb();
  const promo = await findPromo(db.query, code);
  if (!promo) return { ok: false as const, error: "Ce code de réduction n'existe pas." };
  const [store, { products }] = await Promise.all([getStore(), getCatalog()]);
  const lines = (Array.isArray(payload.items) ? payload.items : []).slice(0, 50).flatMap((it) => {
    const p = products.find((x) => x.slug === String(it.slug));
    const qty = Math.max(1, Math.min(99, Number(it.qty) | 0));
    return p ? [{ cents: Math.round(effectivePrice(p) * 100), qty, category: p.category }] : [];
  });
  const subtotal = lines.reduce((a, l) => a + l.cents * l.qty, 0) / 100;
  const zone = store.commerce.shippingZones.find((z) => z.id === payload.zoneId);
  const shippingCents = payload.mode === "retrait" || !zone ? 0 : Math.round(shippingFee(zone, subtotal) * 100);
  const d = computeDiscount(promo, lines, shippingCents);
  if (!d.ok) return { ok: false as const, error: d.error };
  return { ok: true as const, code: promo.code, discount: d.cents / 100, label: d.label, freeShipping: promo.kind === "shipping" };
}
