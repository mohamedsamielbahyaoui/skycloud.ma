"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { normalizePhone } from "@/lib/validation";

type State = { ok?: string; error?: string; fields?: Record<string, string> } | undefined;

const schema = z
  .object({
    name: z.string().trim().min(2, "Indiquez votre nom.").max(80),
    phone: z.string().trim().max(30).default(""),
    email: z.union([z.literal(""), z.string().trim().email("Adresse e-mail invalide.").max(120)]).default(""),
    subject: z.string().trim().max(120).default(""),
    body: z.string().trim().min(10, "Votre message est un peu court.").max(3000),
  })
  .refine((v) => v.phone || v.email, { message: "Indiquez un téléphone ou un e-mail pour qu'on vous réponde.", path: ["phone"] })
  .refine((v) => !v.phone || normalizePhone(v.phone), { message: "Numéro de téléphone marocain invalide (ex. 06 12 34 56 78).", path: ["phone"] });

/** Formulaire de contact : enregistré dans le back-office (Messages). Anti-abus : champ piège + 5 messages par heure et par connexion. */
export async function sendMessage(_p: State, form: FormData): Promise<State> {
  if (String(form.get("website") ?? "")) return { ok: "Message envoyé." };
  const v = (k: string) => String(form.get(k) ?? "");
  const parsed = schema.safeParse({ name: v("name"), phone: v("phone"), email: v("email"), subject: v("subject"), body: v("body") });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { error: parsed.error.issues[0].message, fields };
  }
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
  const db = await getDb();
  if (ip) {
    const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM messages WHERE ip = $1 AND created_at > now() - interval '1 hour'`, [ip]);
    if (n >= 5) return { error: "Vous avez déjà envoyé plusieurs messages. Merci de patienter ou de nous appeler." };
  }
  const m = parsed.data;
  await db.query(`INSERT INTO messages (name, phone, email, subject, body, ip) VALUES ($1,$2,$3,$4,$5,$6)`, [m.name, m.phone ? normalizePhone(m.phone) ?? m.phone : "", m.email, m.subject, m.body, ip]);
  return { ok: "Merci ! Votre message est bien envoyé. Nous vous répondons rapidement." };
}
