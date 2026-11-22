/** Comptes clients : téléphone + mot de passe. Facultatif, la commande sans compte reste possible. */
import { cookies, headers } from "next/headers";
import { getDb } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { CUSTOMER_COOKIE, CUSTOMER_DAYS, readCustomer, signCustomer } from "./session-token";
import { normalizePhone } from "./validation";

export type Customer = { id: number; phone: string; name: string; city: string; address: string; marketingOptin: boolean; deletionPending: boolean };

export async function getCustomer(): Promise<Customer | null> {
  const id = await readCustomer((await cookies()).get(CUSTOMER_COOKIE)?.value);
  if (!id) return null;
  const [c] = await (await getDb()).query<Customer>(
    `SELECT id, phone, name, city, address, marketing_optin AS "marketingOptin",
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

type Result = { ok: true } | { ok: false; error: string; field?: string };

/** 8 essais par quart d'heure, par téléphone et par connexion. */
async function throttled(keys: string[]) {
  const rows = await (await getDb()).query<{ n: number }>(`SELECT count(*)::int AS n FROM login_attempts WHERE key = ANY($1::text[]) AND at > now() - interval '15 minutes' GROUP BY key`, [keys]);
  return rows.some((r) => r.n >= 8);
}
async function keysFor(phone: string) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return [`cust:tel:${phone}`, ...(ip ? [`cust:ip:${ip}`] : [])];
}

export async function registerCustomer(input: { name: string; phone: string; password: string }): Promise<Result> {
  const name = input.name.trim().slice(0, 80);
  const phone = normalizePhone(input.phone);
  if (name.length < 3) return { ok: false, error: "Indiquez votre nom complet.", field: "name" };
  if (!phone) return { ok: false, error: "Numéro de téléphone marocain invalide (ex. 06 12 34 56 78).", field: "phone" };
  if (input.password.length < 8 || input.password.length > 200) return { ok: false, error: "Mot de passe : 8 caractères minimum.", field: "password" };
  const keys = await keysFor(phone);
  if (await throttled(keys)) return { ok: false, error: "Trop d'essais. Réessayez dans quelques minutes." };
  const db = await getDb();
  await db.query(`INSERT INTO login_attempts (key) SELECT unnest($1::text[])`, [keys]);
  const [dup] = await db.query(`SELECT 1 FROM customers WHERE phone = $1`, [phone]);
  if (dup) return { ok: false, error: "Un compte existe déjà avec ce numéro : connectez-vous.", field: "phone" };
  const [c] = await db.query<{ id: number }>(`INSERT INTO customers (phone, name, password_hash) VALUES ($1,$2,$3) RETURNING id`, [phone, name, await hashPassword(input.password)]);
  await openSession(c.id);
  return { ok: true };
}

export async function loginCustomer(input: { phone: string; password: string }): Promise<Result> {
  const phone = normalizePhone(input.phone) ?? "";
  const keys = await keysFor(phone || "invalide");
  if (await throttled(keys)) return { ok: false, error: "Trop d'essais. Réessayez dans quelques minutes." };
  const db = await getDb();
  const [c] = phone ? await db.query<{ id: number; password_hash: string }>(`SELECT id, password_hash FROM customers WHERE phone = $1`, [phone]) : [];
  const valid = await verifyPassword(input.password, c?.password_hash ?? "scrypt$00$00");
  if (!c || !valid) {
    await db.query(`INSERT INTO login_attempts (key) SELECT unnest($1::text[])`, [keys]);
    return { ok: false, error: "Téléphone ou mot de passe incorrect." };
  }
  await openSession(c.id);
  return { ok: true };
}
