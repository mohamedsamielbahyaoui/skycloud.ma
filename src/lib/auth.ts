/** Authentification du back-office. Chaque page et chaque action admin appelle requireAdmin(). */
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";
import { clientIp } from "./client-ip";
import { verifyPassword } from "./password";
import { audit } from "./audit";
import { read2fa, readSession, SESSION_COOKIE, SESSION_DAYS, sign2fa, signSession, TWOFA_COOKIE } from "./session-token";
import { openSecret, verifyTotp } from "./totp";

const MAX_ATTEMPTS = 5;
const WINDOW_MIN = 15;

export async function getAdmin() {
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const db = await getDb();
  const [user] = await db.query<{ id: number; email: string; role: AdminRole }>(`SELECT id, email, role FROM admin_users WHERE id = $1`, [session.adminId]);
  return user ?? null;
}

export type AdminRole = "admin" | "gestionnaire" | "employe";
export const ROLE_LABELS: Record<AdminRole, string> = { admin: "Administrateur", gestionnaire: "Gestionnaire", employe: "Employé" };
export const ROLE_HELP: Record<AdminRole, string> = {
  admin: "Tout, y compris les paramètres, les accès et le journal.",
  gestionnaire: "Commandes, produits, stock, promotions, clients et statistiques.",
  employe: "Commandes et stock uniquement.",
};

/** Catalogue, prix, promotions, clients, statistiques : administrateur ou gestionnaire (pas l'employé). */
export async function requireManager() {
  const admin = await requireAdmin();
  if (admin.role === "employe") redirect("/admin/commandes");
  return admin;
}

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

/** Ouvre la session du back-office (cookie signé, httpOnly). */
export async function openAdminSession(user: { id: number; email: string }) {
  const jar = await cookies();
  jar.set(TWOFA_COOKIE, "", { path: "/admin", maxAge: 0 });
  jar.set(SESSION_COOKIE, await signSession(user.id, user.email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function login(email: string, password: string): Promise<{ ok: true } | { ok: false; error: string; twoFactor?: boolean }> {
  const db = await getDb();
  const key = email.toLowerCase();
  // Deux compteurs : par compte (5 essais) et par connexion (20 essais, quel que soit le compte visé)
  const h = await headers();
  const ip = clientIp(h);
  const ipKey = ip ? `login:ip:${ip}` : "";
  const rows = await db.query<{ key: string; n: number }>(
    `SELECT key, count(*) AS n FROM login_attempts WHERE key IN (SELECT value FROM json_each($1)) AND at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${WINDOW_MIN} minutes') GROUP BY key`,
    [[key, ipKey].filter(Boolean)],
  );
  const n = rows.find((r) => r.key === key)?.n ?? 0;
  if ((ipKey && (rows.find((r) => r.key === ipKey)?.n ?? 0) >= 20) || n >= MAX_ATTEMPTS) return { ok: false, error: `Trop de tentatives. Réessayez dans ${WINDOW_MIN} minutes.` };

  const [user] = await db.query<{ id: number; email: string; password_hash: string; totp_enabled: boolean }>(`SELECT * FROM admin_users WHERE email = $1`, [key]);
  // Vérifie toujours un hachage, même si le compte n'existe pas (temps de réponse constant)
  const valid = await verifyPassword(password, user?.password_hash ?? "scrypt$00$00");
  if (!user || !valid) {
    await db.query(`INSERT INTO login_attempts (key) SELECT value FROM json_each($1)`, [[key, ipKey].filter(Boolean)]);
    return { ok: false, error: "E-mail ou mot de passe incorrect." };
  }
  await db.query(`DELETE FROM login_attempts WHERE key = $1 OR at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')`, [key]);
  // Double authentification : mot de passe correct, on attend encore le code de l'application (5 minutes)
  if (user.totp_enabled) {
    (await cookies()).set(TWOFA_COOKIE, await sign2fa(user.id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/admin", maxAge: 300 });
    return { ok: false, error: "", twoFactor: true };
  }
  await db.query(`UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1`, [user.id]);
  await audit("connexion", "", ip ? `Adresse ${ip}` : "", db.query, { id: user.id, email: user.email });
  await openAdminSession(user);
  return { ok: true };
}

/** Deuxième étape : code à 6 chiffres. 5 essais par quart d'heure. */
export async function loginSecondFactor(code: string): Promise<{ ok: true } | { ok: false; error: string; expired?: boolean }> {
  const id = await read2fa((await cookies()).get(TWOFA_COOKIE)?.value);
  if (!id) return { ok: false, error: "Session expirée : reconnectez-vous.", expired: true };
  const db = await getDb();
  const k = `2fa:${id}`;
  const [{ n }] = await db.query<{ n: number }>(`SELECT count(*) AS n FROM login_attempts WHERE key = $1 AND at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${WINDOW_MIN} minutes')`, [k]);
  if (n >= MAX_ATTEMPTS) return { ok: false, error: `Trop de codes incorrects. Réessayez dans ${WINDOW_MIN} minutes.` };
  const [user] = await db.query<{ id: number; email: string; totp_secret: string | null }>(`SELECT id, email, totp_secret FROM admin_users WHERE id = $1 AND totp_enabled`, [id]);
  const secret = openSecret(user?.totp_secret ?? null);
  if (!user || !secret || !verifyTotp(secret, code)) {
    await db.query(`INSERT INTO login_attempts (key) VALUES ($1)`, [k]);
    return { ok: false, error: "Code incorrect. Saisissez le code à 6 chiffres affiché dans votre application." };
  }
  await db.query(`DELETE FROM login_attempts WHERE key = $1`, [k]);
  await db.query(`UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1`, [user.id]);
  const h = await headers();
  const ip = clientIp(h);
  await audit("connexion", "", `double authentification${ip ? ` · adresse ${ip}` : ""}`, db.query, { id: user.id, email: user.email });
  await openAdminSession(user);
  return { ok: true };
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
}
