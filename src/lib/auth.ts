/** Authentification du back-office. Chaque page et chaque action admin appelle requireAdmin(). */
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";
import { verifyPassword } from "./password";
import { readSession, SESSION_COOKIE, SESSION_DAYS, signSession } from "./session-token";

const MAX_ATTEMPTS = 5;
const WINDOW_MIN = 15;

export async function getAdmin() {
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const db = await getDb();
  const [user] = await db.query<{ id: number; email: string; role: AdminRole }>(`SELECT id, email, role FROM admin_users WHERE id = $1`, [session.adminId]);
  return user ?? null;
}

export type AdminRole = "admin" | "gestionnaire";
export const ROLE_LABELS: Record<AdminRole, string> = { admin: "Administrateur", gestionnaire: "Gestionnaire" };

/** Réservé au rôle « admin » : paramètres de la boutique et comptes du back-office. */
export async function requireOwner() {
  const admin = await requireAdmin();
  if (admin.role !== "admin") redirect("/admin");
  return admin;
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function login(email: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = await getDb();
  const key = email.toLowerCase();
  // Deux compteurs : par compte (5 essais) et par connexion (20 essais, quel que soit le compte visé)
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
  const ipKey = ip ? `login:ip:${ip}` : "";
  const rows = await db.query<{ key: string; n: number }>(
    `SELECT key, count(*)::int AS n FROM login_attempts WHERE key = ANY($1::text[]) AND at > now() - interval '${WINDOW_MIN} minutes' GROUP BY key`,
    [[key, ipKey].filter(Boolean)],
  );
  const n = rows.find((r) => r.key === key)?.n ?? 0;
  if ((ipKey && (rows.find((r) => r.key === ipKey)?.n ?? 0) >= 20) || n >= MAX_ATTEMPTS) return { ok: false, error: `Trop de tentatives. Réessayez dans ${WINDOW_MIN} minutes.` };

  const [user] = await db.query<{ id: number; email: string; password_hash: string }>(`SELECT * FROM admin_users WHERE email = $1`, [key]);
  // Vérifie toujours un hachage, même si le compte n'existe pas (temps de réponse constant)
  const valid = await verifyPassword(password, user?.password_hash ?? "scrypt$00$00");
  if (!user || !valid) {
    await db.query(`INSERT INTO login_attempts (key) SELECT unnest($1::text[])`, [[key, ipKey].filter(Boolean)]);
    return { ok: false, error: "E-mail ou mot de passe incorrect." };
  }
  await db.query(`DELETE FROM login_attempts WHERE key = $1 OR at < now() - interval '1 day'`, [key]);

  (await cookies()).set(SESSION_COOKIE, await signSession(user.id, user.email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  return { ok: true };
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
}
