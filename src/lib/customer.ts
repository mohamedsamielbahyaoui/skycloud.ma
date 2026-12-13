/** Comptes clients : e-mail + mot de passe (le téléphone sert aux livraisons). Facultatif, la commande sans compte reste possible. */
import { cookies, headers } from "next/headers";
import { getDb } from "./db";
import { clientIp } from "./client-ip";
import { hashPassword, verifyPassword } from "./password";
import { CUSTOMER_COOKIE, CUSTOMER_DAYS, readCustomer, signCustomer } from "./session-token";
import { normalizePhone, optionalEmail } from "./validation";

export type Customer = { id: number; phone: string; name: string; email: string; city: string; address: string; marketingOptin: boolean; deletionPending: boolean };

export async function getCustomer(): Promise<Customer | null> {
  const id = await readCustomer((await cookies()).get(CUSTOMER_COOKIE)?.value);
  if (!id) return null;
  const [c] = await (await getDb()).query<Customer>(
    `SELECT id, phone, name, email, city, address, marketing_optin AS "marketingOptin",
            EXISTS (SELECT 1 FROM deletion_requests d WHERE d.customer_id = c.id AND d.status = 'ouverte') AS "deletionPending"
     FROM customers c WHERE id = $1`,
    [id],
  );
  return c ?? null;
}

async function openSession(id: number) {
  (await cookies()).set(CUSTOMER_COOKIE, await signCustomer(id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: CUSTOMER_DAYS * 86400 });
}
export async function closeCustomerSession() {
  (await cookies()).delete(CUSTOMER_COOKIE);
}

type Result = { ok: true; id?: number; email?: string; name?: string } | { ok: false; error: string; field?: string };

/** 8 essais par quart d'heure, par téléphone et par connexion. */
async function throttled(keys: string[]) {
  const rows = await (await getDb()).query<{ n: number }>(`SELECT count(*) AS n FROM login_attempts WHERE key IN (SELECT value FROM json_each($1)) AND at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-15 minutes') GROUP BY key`, [keys]);
  return rows.some((r) => r.n >= 8);
}
async function keysFor(id: string) {
  const h = await headers();
  const ip = clientIp(h);
  return [`cust:id:${id}`, ...(ip ? [`cust:ip:${ip}`] : [])];
}

export async function registerCustomer(input: { name: string; phone: string; password: string; email?: string }): Promise<Result> {
  const name = input.name.trim().slice(0, 80);
  const phone = normalizePhone(input.phone);
  const mail = optionalEmail.safeParse(input.email ?? "");
  if (name.length < 3) return { ok: false, error: "Indiquez votre nom complet.", field: "name" };
  if (!mail.success) return { ok: false, error: mail.error.issues[0]?.message ?? "Adresse e-mail invalide.", field: "email" };
  const email = mail.data;
  if (!email) return { ok: false, error: "Indiquez votre adresse e-mail : elle sert à vous connecter.", field: "email" };
  if (!phone) return { ok: false, error: "Numéro de téléphone marocain invalide (ex. 06 12 34 56 78).", field: "phone" };
  if (input.password.length < 8 || input.password.length > 200) return { ok: false, error: "Mot de passe : 8 caractères minimum.", field: "password" };
  const keys = await keysFor(email);
  if (await throttled(keys)) return { ok: false, error: "Trop d'essais. Réessayez dans quelques minutes." };
  const db = await getDb();
  await db.query(`INSERT INTO login_attempts (key) SELECT value FROM json_each($1)`, [keys]);
  const [dupMail] = await db.query(`SELECT 1 FROM customers WHERE email = $1`, [email]);
  if (dupMail) return { ok: false, error: "Un compte existe déjà avec cet e-mail : connectez-vous.", field: "email" };
  const [dup] = await db.query(`SELECT 1 FROM customers WHERE phone = $1`, [phone]);
  if (dup) return { ok: false, error: "Un compte existe déjà avec ce numéro de téléphone : connectez-vous.", field: "phone" };
  const [c] = await db.query<{ id: number }>(`INSERT INTO customers (phone, name, password_hash, email) VALUES ($1,$2,$3,$4) RETURNING id`, [phone, name, await hashPassword(input.password), email]);
  await openSession(c.id);
  return { ok: true, id: c.id, email, name };
}

/** Connexion par e-mail (les anciens comptes sans e-mail peuvent encore utiliser leur numéro). */
export async function loginCustomer(input: { email: string; password: string }): Promise<Result> {
  const raw = input.email.trim().toLowerCase().slice(0, 120);
  const phone = raw.includes("@") ? null : normalizePhone(raw);
  const keys = await keysFor(raw || "invalide");
  if (await throttled(keys)) return { ok: false, error: "Trop d'essais. Réessayez dans quelques minutes." };
  const db = await getDb();
  const [c] = raw.includes("@")
    ? await db.query<{ id: number; password_hash: string }>(`SELECT id, password_hash FROM customers WHERE email = $1`, [raw])
    : phone
      ? await db.query<{ id: number; password_hash: string }>(`SELECT id, password_hash FROM customers WHERE phone = $1`, [phone])
      : [];
  const valid = await verifyPassword(input.password, c?.password_hash ?? "scrypt$00$00");
  if (!c || !valid) {
    await db.query(`INSERT INTO login_attempts (key) SELECT value FROM json_each($1)`, [keys]);
    return { ok: false, error: "E-mail ou mot de passe incorrect." };
  }
  await openSession(c.id);
  return { ok: true, id: c.id };
}
