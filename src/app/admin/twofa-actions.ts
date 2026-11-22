"use server";

import QRCode from "qrcode";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireOwner } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { getStore } from "@/lib/store";
import { newSecret, openSecret, otpauthUri, sealSecret, verifyTotp } from "@/lib/totp";

type Result = { ok: true; qr?: string; secret?: string } | { ok: false; error: string };

/** Étape 1 : nouveau secret (en attente) + QR code à scanner. */
export async function startTotpSetup(): Promise<Result> {
  const me = await requireAdmin();
  const secret = newSecret();
  await (await getDb()).query(`UPDATE admin_users SET totp_pending = $2 WHERE id = $1`, [me.id, sealSecret(secret)]);
  const store = await getStore();
  const svg = await QRCode.toString(otpauthUri(secret, me.email, store.identity.name), { type: "svg", margin: 1, color: { dark: "#0B1026", light: "#FFFFFF" } });
  return { ok: true, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, secret: secret.replace(/(.{4})/g, "$1 ").trim() };
}

/** Étape 2 : le premier code saisi confirme que l'application est bien configurée. */
export async function confirmTotpSetup(code: string): Promise<Result> {
  const me = await requireAdmin();
  const db = await getDb();
  const [u] = await db.query<{ totp_pending: string | null }>(`SELECT totp_pending FROM admin_users WHERE id = $1`, [me.id]);
  const secret = openSecret(u?.totp_pending ?? null);
  if (!secret) return { ok: false, error: "Recommencez l'activation." };
  if (!verifyTotp(secret, code)) return { ok: false, error: "Code incorrect. Vérifiez l'heure du téléphone et saisissez le code actuel." };
  await db.query(`UPDATE admin_users SET totp_secret = totp_pending, totp_pending = NULL, totp_enabled = true WHERE id = $1`, [me.id]);
  await audit("acces.2fa", me.email, "activée");
  revalidatePath("/admin/mon-compte");
  return { ok: true };
}

export async function disableTotp(code: string): Promise<Result> {
  const me = await requireAdmin();
  const db = await getDb();
  const [u] = await db.query<{ totp_secret: string | null }>(`SELECT totp_secret FROM admin_users WHERE id = $1`, [me.id]);
  const secret = openSecret(u?.totp_secret ?? null);
  if (!secret || !verifyTotp(secret, code)) return { ok: false, error: "Code incorrect." };
  await db.query(`UPDATE admin_users SET totp_secret = NULL, totp_pending = NULL, totp_enabled = false WHERE id = $1`, [me.id]);
  await audit("acces.2fa", me.email, "désactivée");
  revalidatePath("/admin/mon-compte");
  return { ok: true };
}

/** Téléphone perdu : l'administrateur retire la double authentification d'un accès. */
export async function resetUserTotp(id: number): Promise<Result> {
  await requireOwner();
  const db = await getDb();
  const [u] = await db.query<{ email: string }>(`UPDATE admin_users SET totp_secret = NULL, totp_pending = NULL, totp_enabled = false WHERE id = $1 RETURNING email`, [Number(id)]);
  await audit("acces.2fa", u?.email ?? `#${id}`, "réinitialisée par l'administrateur");
  revalidatePath("/admin/utilisateurs");
  return { ok: true };
}
