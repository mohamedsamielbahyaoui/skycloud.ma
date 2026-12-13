"use server";

import { redirect } from "next/navigation";
import { closeCustomerSession, getCustomer, loginCustomer, registerCustomer } from "@/lib/customer";
import { getDb } from "@/lib/db";
import { getStore } from "@/lib/store";
import { optionalEmail } from "@/lib/validation";
import { cleanTokens } from "@/lib/session-orders";

/** Commandes passées sans compte pendant la visite : rattachées au compte (jamais celles d'un autre compte). */
async function attachSessionOrders(customerId: number | undefined, form: FormData) {
  const tokens = cleanTokens(String(form.get("orders") ?? ""));
  if (!customerId || !tokens.length) return;
  await (await getDb()).query(`UPDATE orders SET customer_id = $1 WHERE customer_id IS NULL AND public_token IN (SELECT value FROM json_each($2))`, [customerId, tokens]);
}

type State = { error?: string; field?: string; ok?: string; values?: Record<string, string> } | undefined;
const val = (f: FormData, k: string) => String(f.get(k) ?? "").slice(0, 300);

export async function loginCustomerAction(_p: State, form: FormData): Promise<State> {
  const r = await loginCustomer({ email: val(form, "email"), password: val(form, "password") });
  if (!r.ok) return { error: r.error, values: { email: val(form, "email") } };
  await attachSessionOrders(r.id, form);
  redirect(val(form, "next") === "commande" ? "/commande" : "/compte");
}

export async function registerCustomerAction(_p: State, form: FormData): Promise<State> {
  const r = await registerCustomer({ name: val(form, "name"), phone: val(form, "phone"), password: val(form, "password"), email: val(form, "email") });
  if (!r.ok) return { error: r.error, field: r.field, values: { name: val(form, "name"), phone: val(form, "phone"), email: val(form, "email") } };
  await attachSessionOrders(r.id, form);
  // E-mail de bienvenue ; un échec n'empêche pas l'inscription
  if (r.email) {
    const [{ inBackground, sendWelcome }, store] = await Promise.all([import("@/lib/email/send"), getStore()]);
    await inBackground(sendWelcome(store, r.email, { name: r.name ?? "" }));
  }
  redirect(val(form, "next") === "commande" ? "/commande" : "/compte");
}

export async function logoutCustomerAction() {
  await closeCustomerSession();
  redirect("/");
}

export async function updateProfileAction(_p: State, form: FormData): Promise<State> {
  const me = await getCustomer();
  if (!me) redirect("/compte");
  const name = val(form, "name").trim().slice(0, 80);
  if (name.length < 3) return { error: "Indiquez votre nom complet.", field: "name" };
  const mail = optionalEmail.safeParse(val(form, "email"));
  if (!mail.success) return { error: mail.error.issues[0]?.message ?? "Adresse e-mail invalide.", field: "email" };
  if (!mail.data) return { error: "Indiquez votre adresse e-mail : elle sert à vous connecter.", field: "email" };
  const [taken] = await (await getDb()).query(`SELECT 1 FROM customers WHERE email = $1 AND id <> $2`, [mail.data, me.id]);
  if (taken) return { error: "Cette adresse e-mail est déjà utilisée par un autre compte.", field: "email" };
  await (await getDb()).query(`UPDATE customers SET name = $2, city = $3, address = $4, marketing_optin = $5, email = $6 WHERE id = $1`, [
    me.id,
    name,
    val(form, "city").trim().slice(0, 60),
    val(form, "address").trim().slice(0, 200),
    form.get("optin") === "on",
    mail.data,
  ]);
  return { ok: "Informations enregistrées." };
}

/** Loi 09-08 : le client demande la suppression de son compte ; le magasin la traite depuis le back-office. */
export async function requestDeletionAction(_p: State, form: FormData): Promise<State> {
  const me = await getCustomer();
  if (!me) redirect("/compte");
  if (me.deletionPending) return { ok: "Votre demande est déjà enregistrée : le magasin la traite rapidement." };
  await (await getDb()).query(`INSERT INTO deletion_requests (customer_id, phone, name, reason) VALUES ($1,$2,$3,$4)`, [me.id, me.phone, me.name, val(form, "reason").trim().slice(0, 500)]);
  return { ok: "Demande enregistrée. Le magasin supprimera votre compte et vous préviendra." };
}
