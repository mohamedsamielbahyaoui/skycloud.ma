"use server";

/** Commandes de démonstration (boutique en mode démo, rôle administrateur uniquement). */
import { audit } from "@/lib/audit";
import { requireOwner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { clearDemoSeed, countDemoSeed, seedDemoOrders } from "@/lib/demo-orders";
import { getStore, isDemoMode } from "@/lib/store";

type Result = { ok: true; count: number } | { ok: false; error: string };
const MAX_SEEDED = 1200;

export async function generateDemoOrders(): Promise<Result> {
  await requireOwner();
  if (!isDemoMode()) return { ok: false, error: "Disponible uniquement en mode démonstration." };
  try {
    const db = await getDb();
    if ((await countDemoSeed(db.query)) >= MAX_SEEDED) return { ok: false, error: `Déjà ${MAX_SEEDED} commandes de démonstration : supprimez-les avant d'en créer d'autres.` };
    const store = await getStore();
    const count = await seedDemoOrders(db, store.commerce.shippingZones, { count: 420, days: 240 });
    await audit("demo.commandes", `${count} commandes créées`);
    return { ok: true, count };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Création impossible." };
  }
}

export async function deleteDemoOrders(): Promise<Result> {
  await requireOwner();
  try {
    const count = await clearDemoSeed(await getDb());
    await audit("demo.commandes", `${count} commandes supprimées`);
    return { ok: true, count };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Suppression impossible." };
  }
}
