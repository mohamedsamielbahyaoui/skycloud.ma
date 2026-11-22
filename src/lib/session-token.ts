/** Jeton de session administrateur (JWT signé). Compatible middleware (edge). */
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "admin_session";
export const SESSION_DAYS = 7;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return new TextEncoder().encode(s);
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET manquant ou trop court (32 caractères minimum).");
  return new TextEncoder().encode("dev-only-secret-change-me-in-production-0000");
}

type Kind = "admin" | "customer";

/** Jeton signé pour un type de compte. L'audience empêche d'utiliser un jeton client comme jeton administrateur. */
async function sign(kind: Kind, id: number, days: number, extra: Record<string, string> = {}) {
  return new SignJWT(extra).setProtectedHeader({ alg: "HS256" }).setSubject(String(id)).setAudience(kind).setIssuedAt().setExpirationTime(`${days}d`).sign(secret());
}
async function read(kind: Kind, token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], audience: kind });
    const id = Number(payload.sub);
    return Number.isInteger(id) ? { id, payload } : null;
  } catch {
    return null;
  }
}

export const signSession = (adminId: number, email: string) => sign("admin", adminId, SESSION_DAYS, { email });
export async function readSession(token: string | undefined) {
  const s = await read("admin", token);
  return s ? { adminId: s.id, email: String(s.payload.email ?? "") } : null;
}

export const CUSTOMER_COOKIE = "customer_session";
export const CUSTOMER_DAYS = 60;
export const signCustomer = (id: number) => sign("customer", id, CUSTOMER_DAYS);
export const readCustomer = async (token: string | undefined) => (await read("customer", token))?.id ?? null;

/** Étape intermédiaire de connexion : mot de passe vérifié, code de double authentification attendu (5 minutes). */
export const TWOFA_COOKIE = "admin_2fa";
export async function sign2fa(adminId: number) {
  return new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(String(adminId)).setAudience("admin-2fa").setIssuedAt().setExpirationTime("5m").sign(secret());
}
export async function read2fa(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], audience: "admin-2fa" });
    const id = Number(payload.sub);
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
}
