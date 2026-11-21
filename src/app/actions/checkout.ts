"use server";

import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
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
  if (!parsed.success) return { ok: false, error: "Vérifiez les champs signalés.", fields: fieldErrors(parsed.error) };

  const store = await getStore();
  if (!store.commerce.cashOnDelivery && !store.commerce.storePickup) return { ok: false, error: "La commande en ligne n'est pas disponible pour le moment." };
  // Limite les envois en rafale : 6 commandes par demi-heure et par connexion, 4 par téléphone
  const db = await getDb();
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
  const maxIp = Number(process.env.ORDER_LIMIT_PER_IP) || 6;
  const maxPhone = Number(process.env.ORDER_LIMIT_PER_PHONE) || 4;
  // Sans adresse connue (développement local), seule la limite par téléphone s'applique
  const keys = [ip ? `order:ip:${ip}` : "", `order:tel:${parsed.data.phone}`].filter(Boolean);
  const counts = await db.query<{ key: string; n: number }>(`SELECT key, count(*)::int AS n FROM login_attempts WHERE key = ANY($1::text[]) AND at > now() - interval '30 minutes' GROUP BY key`, [keys]);
  const n = (k: string) => counts.find((c) => c.key === k)?.n ?? 0;
  if ((ip && n(`order:ip:${ip}`) >= maxIp) || n(`order:tel:${parsed.data.phone}`) >= maxPhone) return { ok: false, error: "Trop de commandes en peu de temps. Réessayez dans quelques minutes ou contactez le magasin." };
  try {
    const order = await createOrder(db, parsed.data, { zones: store.commerce.shippingZones, demoMode: store.demoMode, storePickup: store.commerce.storePickup, customerId: (await getCustomer())?.id ?? null });
    await db.query(`INSERT INTO login_attempts (key) SELECT unnest($1::text[])`, [keys]);
    revalidateTag("catalog"); // les stocks ont changé
    return { ok: true, token: order.publicToken };
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.message, slug: e.slug };
    console.error("placeOrder", e);
    return { ok: false, error: "Une erreur est survenue. Votre commande n'a pas été enregistrée, merci de réessayer." };
  }
}
