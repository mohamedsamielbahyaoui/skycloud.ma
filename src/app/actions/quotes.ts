"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { storeConfig } from "@config/store.config";
import { effectivePrice, getCatalog } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { normalizePhone } from "@/lib/validation";

type Fields = Record<string, string>;

export type QuoteLine = { name: string; sku: string; qty: number; unit: number; total: number };
export type Quote = {
  number: string;
  date: string;
  validUntil: string;
  client: { name: string; company: string; ice: string; phone: string; city: string; email: string };
  lines: QuoteLine[];
  subtotal: number;
  discountPct: number;
  discount: number;
  total: number;
};
type QuoteState = { quote?: Quote; error?: string; fields?: Fields };
type FormState = { ok?: string; error?: string; fields?: Fields } | undefined;

const phoneField = z
  .string()
  .trim()
  .min(1, "Indiquez votre numéro de téléphone.")
  .refine((v) => normalizePhone(v) !== null, "Numéro de téléphone marocain invalide (ex. 06 12 34 56 78).");

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
}
function issues(e: z.ZodError) {
  const fields: Fields = {};
  for (const i of e.issues) fields[String(i.path[0])] ??= i.message;
  return { error: e.issues[0].message, fields };
}
/** Anti-abus : nombre de demandes de ce type envoyées depuis cette connexion dans l'heure. */
async function recent(ip: string, subjectLike: string) {
  if (!ip) return 0;
  const db = await getDb();
  const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM messages WHERE ip = $1 AND subject LIKE $2 AND created_at > now() - interval '1 hour'`, [ip, subjectLike]);
  return n;
}

/* ───────────── Devis depuis le panier ───────────── */

const quoteSchema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom.").max(80),
  company: z.string().trim().max(120).default(""),
  ice: z.string().trim().max(30).default(""),
  phone: phoneField,
  city: z.string().trim().max(80).default(""),
  email: z.union([z.literal(""), z.string().trim().email("Adresse e-mail invalide.").max(120)]).default(""),
});

/** Remise grosses commandes : palier le plus élevé atteint par le sous-total. */
function tierFor(subtotal: number) {
  return [...storeConfig.quotes.discounts].sort((a, b) => b.min - a.min).find((d) => subtotal >= d.min)?.pct ?? 0;
}

/**
 * Crée un devis à partir du panier : prix relus dans le catalogue (jamais ceux du navigateur),
 * remise par palier, numéro DV-AAMM-0000. Le devis est aussi enregistré dans le back-office (Messages)
 * pour que le magasin rappelle le client.
 */
export async function createQuote(items: { slug: string; qty: number }[], form: Record<string, string>): Promise<QuoteState> {
  const parsed = quoteSchema.safeParse(form);
  if (!parsed.success) return issues(parsed.error);
  const c = parsed.data;
  const { products } = await getCatalog();
  const bySlug = new Map(products.filter((p) => p.active).map((p) => [p.slug, p]));
  const lines: QuoteLine[] = items.slice(0, 60).flatMap(({ slug, qty }) => {
    const p = bySlug.get(String(slug));
    const q = Math.max(1, Math.min(999, Math.floor(Number(qty) || 1)));
    if (!p) return [];
    const unit = effectivePrice(p);
    return [{ name: p.name, sku: p.sku ?? "", qty: q, unit, total: Math.round(unit * q * 100) / 100 }];
  });
  if (!lines.length) return { error: "Votre panier est vide : ajoutez des produits pour obtenir un devis." };

  const ip = await clientIp();
  if ((await recent(ip, "Devis DV-%")) >= 10) return { error: "Vous avez déjà demandé plusieurs devis. Merci de patienter ou de nous appeler." };

  const subtotal = Math.round(lines.reduce((a, l) => a + l.total, 0) * 100) / 100;
  const discountPct = tierFor(subtotal);
  const discount = Math.round((subtotal * discountPct) / 100); // arrondie au dirham
  const total = Math.round((subtotal - discount) * 100) / 100;
  const now = new Date();
  const validUntil = new Date(now.getTime() + storeConfig.quotes.validityDays * 86400000);
  const phone = normalizePhone(c.phone) ?? c.phone;

  const head = [c.company && `Société : ${c.company}${c.ice ? ` (ICE ${c.ice})` : ""}`, c.city && `Ville : ${c.city}`].filter(Boolean);
  const body = [
    ...head,
    ...(head.length ? [""] : []),
    ...lines.map((l) => `• ${l.qty} × ${l.name}${l.sku ? ` [${l.sku}]` : ""} : ${formatPrice(l.total)}`),
    "",
    `Sous-total : ${formatPrice(subtotal)}`,
    ...(discountPct ? [`Remise grosse commande (${discountPct} %) : −${formatPrice(discount)}`] : []),
    `Total : ${formatPrice(total)}`,
  ].join("\n");
  const db = await getDb();
  const [{ id }] = await db.query<{ id: number }>(
    `INSERT INTO messages (name, phone, email, subject, body, ip) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [c.name, phone, c.email, "Devis DV-", body, ip],
  );
  const yymm = now.toISOString().slice(2, 7).replace("-", "");
  const number = `DV-${yymm}-${String(id).padStart(4, "0")}`;
  await db.query(`UPDATE messages SET subject = $1 WHERE id = $2`, [`Devis ${number}`, id]);

  return {
    quote: { number, date: now.toISOString(), validUntil: validUntil.toISOString(), client: { ...c, phone }, lines, subtotal, discountPct, discount, total },
  };
}

/* ───────────── Demande de devis caméras ───────────── */

const cameraSchema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom.").max(80),
  phone: phoneField,
  city: z.string().trim().min(2, "Indiquez votre ville.").max(80),
  place: z.string().trim().min(1, "Choisissez le type de lieu.").max(60),
  cameras: z.string().trim().min(1, "Indiquez le nombre de caméras.").max(40),
  location: z.string().trim().max(60).default(""),
  install: z.string().trim().max(40).default(""),
  options: z.array(z.string().trim().max(60)).max(10).default([]),
  body: z.string().trim().max(2000).default(""),
});

/** Formulaire « Devis caméras » : la demande arrive dans le back-office (Messages). Champ piège + 5 demandes par heure. */
export async function requestCameraQuote(_p: FormState, form: FormData): Promise<FormState> {
  if (String(form.get("website") ?? "")) return { ok: "Demande envoyée." };
  const v = (k: string) => String(form.get(k) ?? "");
  const parsed = cameraSchema.safeParse({
    name: v("name"), phone: v("phone"), city: v("city"), place: v("place"), cameras: v("cameras"),
    location: v("location"), install: v("install"), options: form.getAll("options").map(String), body: v("body"),
  });
  if (!parsed.success) return issues(parsed.error);
  const ip = await clientIp();
  if ((await recent(ip, "Devis caméras%")) >= 5) return { error: "Vous avez déjà envoyé plusieurs demandes. Merci de patienter ou de nous appeler." };
  const m = parsed.data;
  const body = [
    `Lieu : ${m.place}`,
    `Nombre de caméras : ${m.cameras}`,
    m.location && `Emplacement : ${m.location}`,
    m.options.length ? `Options : ${m.options.join(", ")}` : "",
    m.install && `Installation : ${m.install}`,
    `Ville : ${m.city}`,
    m.body && `\nMessage : ${m.body}`,
  ]
    .filter(Boolean)
    .join("\n");
  const db = await getDb();
  await db.query(`INSERT INTO messages (name, phone, email, subject, body, ip) VALUES ($1,$2,$3,$4,$5,$6)`, [m.name, normalizePhone(m.phone) ?? m.phone, "", `Devis caméras · ${m.city}`, body, ip]);
  return { ok: "Merci ! Votre demande de devis est bien envoyée. Nous vous rappelons rapidement." };
}
