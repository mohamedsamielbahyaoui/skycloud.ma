"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { openAdminSession, requireOwner, ROLE_LABELS, type AdminRole } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";

type Result = { ok: true; link?: string; message?: string } | { ok: false; error: string };
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  role: z.enum(["admin", "gestionnaire", "employe"]),
});

/** Crée un lien d'activation (48 h, une seule utilisation). Seul le lien permet de choisir le mot de passe. */
export async function createInvite(payload: unknown, origin: string): Promise<Result> {
  const me = await requireOwner();
  const p = inviteSchema.safeParse(payload);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const db = await getDb();
  const [dup] = await db.query(`SELECT 1 FROM admin_users WHERE email = $1`, [p.data.email]);
  if (dup) return { ok: false, error: "Un accès existe déjà pour cet e-mail." };
  await db.query(`DELETE FROM admin_invites WHERE email = $1 AND used_at IS NULL`, [p.data.email]);
  const token = randomBytes(24).toString("base64url");
  await db.query(`INSERT INTO admin_invites (token_hash, email, role, expires_at, created_by) VALUES ($1,$2,$3, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+48 hours'), $4)`, [
    hash(token),
    p.data.email,
    p.data.role,
    me.email,
  ]);
  await audit("acces.invite", p.data.email, ROLE_LABELS[p.data.role]);
  revalidatePath("/admin/utilisateurs");
  const base = /^https?:\/\/[\w.-]+(:\d+)?$/.test(origin) ? origin : "";
  return { ok: true, link: `${base}/admin/activation/${token}` };
}

export async function revokeInvite(email: string): Promise<Result> {
  await requireOwner();
  await (await getDb()).query(`DELETE FROM admin_invites WHERE email = $1 AND used_at IS NULL`, [String(email)]);
  revalidatePath("/admin/utilisateurs");
  return { ok: true };
}

/** Lecture d'une invitation (page d'activation). */
export async function readInvite(token: string) {
  if (!/^[\w-]{20,80}$/.test(token)) return null;
  const [inv] = await (await getDb()).query<{ email: string; role: string }>(
    `SELECT email, role FROM admin_invites WHERE token_hash = $1 AND used_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
    [hash(token)],
  );
  return inv ?? null;
}

/** La personne invitée choisit son mot de passe : l'accès est créé et elle est connectée. */
export async function activateInvite(token: string, password: string): Promise<Result> {
  if (String(password).length < 10) return { ok: false, error: "Mot de passe : 10 caractères minimum." };
  const db = await getDb();
  const inv = await readInvite(String(token));
  if (!inv) return { ok: false, error: "Ce lien n'est plus valable (déjà utilisé ou expiré). Demandez une nouvelle invitation." };
  const [dup] = await db.query(`SELECT 1 FROM admin_users WHERE email = $1`, [inv.email]);
  if (dup) return { ok: false, error: "Un accès existe déjà pour cet e-mail." };
  const [u] = await db.query<{ id: number }>(`INSERT INTO admin_users (email, password_hash, role) VALUES ($1,$2,$3) RETURNING id`, [inv.email, await hashPassword(password), inv.role]);
  await db.query(`UPDATE admin_invites SET used_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE token_hash = $1`, [hash(String(token))]);
  await audit("acces.active", inv.email, ROLE_LABELS[inv.role as AdminRole] ?? inv.role, db.query, { id: u.id, email: inv.email });
  await openAdminSession({ id: u.id, email: inv.email });
  return { ok: true };
}
