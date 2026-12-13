/**
 * Envoi des e-mails par Resend (https://resend.com), sans dépendance : un simple appel HTTPS.
 *   RESEND_API_KEY : secret du Worker (jamais dans le dépôt).
 *   MAIL_FROM      : facultatif, ex. « Sky Cloud <commandes@skycloud.ma> » ; par défaut commandes@<domaine du site>.
 * Un e-mail qui échoue ne bloque jamais l'inscription ni la commande : l'erreur est seulement journalisée.
 */
import type { Order } from "../orders";
import type { Store } from "../store";
import { orderCustomerEmail, orderCustomerVariables, orderShopEmail, orderShopVariables, welcomeEmail, welcomeVariables, type Email } from "./templates";

/**
 * Modèles publiés dans Resend (compte de la boutique → Templates).
 * Si un modèle est refusé (supprimé, non publié…), l'e-mail part quand même avec le HTML du site.
 * Remplaçables sans redéployer le code par les variables RESEND_TPL_*.
 */
const TEMPLATES = {
  bienvenue: process.env.RESEND_TPL_BIENVENUE || "b3bfb748-6851-47e5-903c-e1184ee8fe72",
  "commande-client": process.env.RESEND_TPL_COMMANDE_CLIENT || "efadcffe-6cba-46f0-9df5-53aa3c7afbc3",
  "commande-magasin": process.env.RESEND_TPL_COMMANDE_MAGASIN || "d00aa961-683f-4d03-bc3e-46cd60305325",
} as const;

type Mail = Email & { to: string; replyTo?: string; tag: keyof typeof TEMPLATES; variables?: Record<string, string> };

function fromAddress(store: Store) {
  if (process.env.MAIL_FROM) return process.env.MAIL_FROM;
  const domain = store.domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  // Le nom affiché ne doit contenir ni « < » ni guillemets
  const name = store.identity.name.replace(/[<>"]/g, "").trim() || domain;
  return `${name} <commandes@${domain}>`;
}

async function post(key: string, body: Record<string, unknown>, subject: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) console.error(`[e-mail] Resend a refusé « ${subject} » : ${res.status} ${(await res.text()).slice(0, 300)}`);
  return res.ok;
}

export async function sendMail(store: Store, mail: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[e-mail] RESEND_API_KEY absent : « ${mail.subject} » non envoyé.`);
    return false;
  }
  const base = {
    from: fromAddress(store),
    to: [mail.to],
    subject: mail.subject,
    ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
    tags: [{ name: "type", value: mail.tag }],
  };
  try {
    // 1. Modèle publié dans Resend
    if (mail.variables && TEMPLATES[mail.tag] && (await post(key, { ...base, template: { id: TEMPLATES[mail.tag], variables: mail.variables } }, mail.subject))) return true;
    // 2. Secours : le même e-mail, mis en page par le site
    return await post(key, { ...base, html: mail.html, text: mail.text }, mail.subject);
  } catch (e) {
    console.error(`[e-mail] échec de l'envoi « ${mail.subject} »`, e);
    return false;
  }
}

/**
 * Laisse l'envoi se terminer après la réponse (le client n'attend pas Resend).
 * Sur Workers : ctx.waitUntil ; ailleurs (développement) : simple attente.
 */
export async function inBackground(task: Promise<unknown>) {
  const safe = task.catch((e) => console.error("[e-mail]", e));
  const { onWorkers } = await import("../db");
  if (onWorkers) {
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const { ctx } = await getCloudflareContext({ async: true });
      if (ctx?.waitUntil) return ctx.waitUntil(safe);
    } catch {}
  }
  await safe;
}

/** Adresse du magasin : reçoit les alertes et les réponses des clients. */
const shopAddress = (store: Store) => store.commerce.notifyEmail?.trim() || store.contact.email?.trim() || "";

export async function sendWelcome(store: Store, to: string, customer: { name: string }) {
  if (!to) return false;
  const c = { name: customer.name, email: to };
  return sendMail(store, { ...welcomeEmail(store, c), variables: welcomeVariables(c), to, replyTo: shopAddress(store) || undefined, tag: "bienvenue" });
}

/** Confirmation au client (s'il a donné son e-mail) + alerte au magasin. */
export async function sendOrderEmails(store: Store, order: Order) {
  const shop = shopAddress(store);
  const jobs: Promise<boolean>[] = [];
  if (order.email) jobs.push(sendMail(store, { ...orderCustomerEmail(store, order), variables: orderCustomerVariables(store, order), to: order.email, replyTo: shop || undefined, tag: "commande-client" }));
  if (shop) jobs.push(sendMail(store, { ...orderShopEmail(store, order), variables: orderShopVariables(store, order), to: shop, replyTo: order.email || undefined, tag: "commande-magasin" }));
  const results = await Promise.allSettled(jobs);
  return results.every((r) => r.status === "fulfilled" && r.value);
}
