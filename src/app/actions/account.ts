"use server";

import { redirect } from "next/navigation";
import { closeCustomerSession, getCustomer, loginCustomer, registerCustomer } from "@/lib/customer";
import { getDb } from "@/lib/db";

type State = { error?: string; field?: string; ok?: string; values?: Record<string, string> } | undefined;
const val = (f: FormData, k: string) => String(f.get(k) ?? "").slice(0, 300);

export async function loginCustomerAction(_p: State, form: FormData): Promise<State> {
  const r = await loginCustomer({ phone: val(form, "phone"), password: val(form, "password") });
  if (!r.ok) return { error: r.error, values: { phone: val(form, "phone") } };
  redirect(val(form, "next") === "commande" ? "/commande" : "/compte");
}

export async function registerCustomerAction(_p: State, form: FormData): Promise<State> {
  const r = await registerCustomer({ name: val(form, "name"), phone: val(form, "phone"), password: val(form, "password") });
  if (!r.ok) return { error: r.error, field: r.field, values: { name: val(form, "name"), phone: val(form, "phone") } };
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
  await (await getDb()).query(`UPDATE customers SET name = $2, city = $3, address = $4, marketing_optin = $5 WHERE id = $1`, [
    me.id,
    name,
    val(form, "city").trim().slice(0, 60),
    val(form, "address").trim().slice(0, 200),
    form.get("optin") === "on",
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
