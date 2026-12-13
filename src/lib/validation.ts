/** Validation côté serveur de tout ce qui vient du navigateur. */
import { z } from "zod";
import { MAX_LINES, MAX_QTY_PER_LINE, MAX_UNITS, QTY_LIMIT_MESSAGE } from "./order-limits";

const text = (max: number) => z.string().trim().max(max);

/** E-mail facultatif (vide accepté), mis en minuscules. */
export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .refine((v) => v === "" || z.string().email().safeParse(v).success, "Adresse e-mail invalide (ex. nom@gmail.com).")
  .default("");

/** Téléphone marocain : 06 12 34 56 78, 0612345678, +212 6 12 34 56 78… → « 0612345678 » */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[^\d+]/g, "");
  const m = /^(?:\+212|00212|212|0)([5-7]\d{8})$/.exec(d);
  return m ? `0${m[1]}` : null;
}

export const PICKUP_ZONE = "retrait";

export const checkoutSchema = z
  .object({
    name: text(80).min(3, "Indiquez votre nom complet."),
    phone: z
      .string()
      .transform((v) => normalizePhone(v))
      .refine((v): v is string => v !== null, "Numéro de téléphone marocain invalide (ex. 06 12 34 56 78)."),
    email: optionalEmail,
    mode: z.enum(["livraison", "retrait"]).default("livraison"),
    city: text(60).default(""),
    address: text(200).default(""),
    note: text(300).optional().default(""),
    zoneId: z.string().max(40).default(""),
    acceptCgv: z.literal(true, { message: "Acceptez les conditions générales de vente pour confirmer." }),
    requestId: z.string().regex(/^[\w-]{16,64}$/).optional(),
    promoCode: z.string().trim().max(30).optional(),
    items: z
      .array(z.object({ slug: z.string().min(1).max(200), qty: z.coerce.number().int().min(1).max(MAX_QTY_PER_LINE, QTY_LIMIT_MESSAGE) }))
      .min(1, "Votre panier est vide.")
      .max(MAX_LINES, `Une commande en ligne compte au plus ${MAX_LINES} articles différents. ${QTY_LIMIT_MESSAGE}`),
  })
  .superRefine((v, ctx) => {
    if (v.items.reduce((n, i) => n + i.qty, 0) > MAX_UNITS) ctx.addIssue({ code: "custom", path: ["items"], message: QTY_LIMIT_MESSAGE });
    if (v.mode === "retrait") return; // retrait en magasin : ni zone ni adresse
    if (!v.zoneId) ctx.addIssue({ code: "custom", path: ["zoneId"], message: "Choisissez une zone de livraison." });
    if (v.city.length < 2) ctx.addIssue({ code: "custom", path: ["city"], message: "Indiquez votre ville." });
    if (v.address.length < 6) ctx.addIssue({ code: "custom", path: ["address"], message: "Indiquez une adresse de livraison complète." });
  });
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Mot de passe requis.").max(200),
});

const price = z.coerce.number({ message: "Prix invalide." }).min(0, "Prix invalide.").max(1_000_000);
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Identifiant d'URL invalide (lettres, chiffres et tirets).")
  .max(120);

export const productSchema = z
  .object({
    name: text(160).min(2, "Nom trop court."),
    slug,
    sku: text(60).default(""),
    brand: text(60).default(""),
    category: z.string().min(1, "Choisissez une catégorie."),
    // Prix vide : on le demande (0 reste possible pour « Prix sur demande »)
    price: z.preprocess(
      (v) => (v === "" || v == null ? undefined : v),
      z.coerce.number({ message: "Indiquez le prix (0 = « Prix sur demande »)." }).min(0, "Prix invalide.").max(1_000_000),
    ),
    promoPrice: z.preprocess((v) => (v === "" || v == null ? null : v), price.nullable()),
    stock: z.coerce.number().int("Stock invalide.").min(0, "Stock invalide.").max(100000),
    shortDescription: text(240).default(""),
    description: text(5000).default(""),
    variantGroup: z.preprocess((v) => (v === "" || v == null ? null : v), text(120).nullable()),
    variantLabel: z.preprocess((v) => (v === "" || v == null ? null : v), text(60).nullable()),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
    attributes: z.record(text(60), text(200)).default({}),
    images: z.array(z.string().max(300)).max(10).default([]),
    extra: z
      .object({
        barcode: text(40).optional(),
        manufacturerRef: text(80).optional(),
        subcategory: text(80).optional(),
        condition: text(60).optional(),
        warranty: text(40).optional(),
        promoStart: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Date invalide.").optional(),
        promoEnd: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Date invalide.").optional(),
        lowStock: z.coerce.number().int().min(0).max(1000).optional(),
        seoTitle: text(120).optional(),
        seoDescription: text(320).optional(),
        nameAr: text(160).optional(),
        nameEn: text(160).optional(),
        shortAr: text(240).optional(),
        shortEn: text(240).optional(),
        descriptionAr: text(5000).optional(),
        descriptionEn: text(5000).optional(),
        cutout: z.string().max(300).optional(),
      })
      .default({}),
  })
  .refine((p) => p.promoPrice == null || p.promoPrice < p.price, { message: "Le prix promo doit être inférieur au prix normal.", path: ["promoPrice"] })
  .refine((p) => !p.extra.promoStart || !p.extra.promoEnd || p.extra.promoStart <= p.extra.promoEnd, { message: "La fin de la promotion doit être après son début.", path: ["promoEnd"] });
export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: text(60).min(2, "Nom trop court."),
  slug,
  position: z.coerce.number().int().min(0).max(999).default(0),
  specKeys: z.array(text(60)).max(8).default([]),
  active: z.boolean().default(true),
  seo: z.object({ title: text(120).optional(), description: text(320).optional(), intro: text(1500).optional() }).optional(),
});

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide (format #RRGGBB).");

export const settingsSchema = z.object({
  identity: z.object({ name: text(60).min(2), shortName: text(30).min(1), tagline: text(120) }),
  theme: z.object({ accent: hex, dark: hex, highlight: hex }),
  contact: z.object({
    phone: text(30),
    whatsapp: z.string().trim().regex(/^\d{0,15}$/, "WhatsApp : chiffres uniquement, format international sans « + » (ex. 212612345678)."),
    email: z.union([z.literal(""), z.string().trim().email("E-mail invalide.")]),
    address: text(200),
    mapsUrl: z.union([z.literal(""), z.string().trim().url("Lien Google Maps invalide.").max(500)]),
    mapsQuery: text(160).default(""),
    mapsPlace: text(200).default(""),
    hours: z.array(z.object({ days: text(40).min(1), time: text(40).min(1) })).max(7),
    social: z
      .object({
        instagram: z.union([z.literal(""), z.string().trim().url("Lien Instagram invalide.").max(300)]).optional(),
        facebook: z.union([z.literal(""), z.string().trim().url("Lien Facebook invalide.").max(300)]).optional(),
        tiktok: z.union([z.literal(""), z.string().trim().url("Lien TikTok invalide.").max(300)]).optional(),
        youtube: z.union([z.literal(""), z.string().trim().url("Lien YouTube invalide.").max(300)]).optional(),
      })
      .optional(),
    business: z.object({ company: text(120).optional(), ice: text(30).optional(), rc: text(40).optional(), taxId: text(40).optional() }).optional(),
  }),
  commerce: z.object({
    cashOnDelivery: z.boolean(),
    storePickup: z.boolean(),
    shippingZones: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          name: text(60).min(2, "Nom de zone trop court."),
          fee: z.coerce.number().min(0).max(10000),
          freeAbove: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(0).nullable()),
          delay: text(40).default(""),
        }),
      )
      .min(1, "Au moins une zone de livraison est nécessaire.")
      .max(12),
    ordersOpen: z.boolean().optional(),
    notifyEmail: z.union([z.literal(""), z.string().trim().toLowerCase().email("E-mail des alertes de commande invalide.").max(120)]).optional(),
    closedMessage: text(240).optional(),
  }),
  faq: z.array(z.object({ q: text(200).min(3, "Question trop courte."), a: text(2000).min(2, "Réponse manquante.") })).max(30).default([]),
  messages: z.array(text(90).min(1)).max(4),
  legal: z.object({
    livraison: text(6000),
    retours: text(6000),
    cgv: text(6000),
    mentions: text(6000),
    confidentialite: text(6000),
    ar: z.object({ livraison: text(6000), retours: text(6000), cgv: text(6000), mentions: text(6000), confidentialite: text(6000) }).partial().optional(),
    en: z.object({ livraison: text(6000), retours: text(6000), cgv: text(6000), mentions: text(6000), confidentialite: text(6000) }).partial().optional(),
  }),
});

export function firstError(err: z.ZodError) {
  return err.issues[0]?.message ?? "Données invalides.";
}
export function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) out[i.path.join(".")] ??= i.message;
  return out;
}

export const promoSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9]{3,30}$/, "Le code doit contenir 3 à 30 lettres majuscules ou chiffres, sans espace.")),
    kind: z.enum(["percent", "fixed", "shipping"]),
    value: z.coerce.number().min(0).max(100000),
    minAmount: z.coerce.number().min(0).max(1_000_000).default(0),
    startsOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Date invalide.").default(""),
    endsOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Date invalide.").default(""),
    maxUses: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(1).max(1_000_000).nullable()),
    categories: z.array(z.string().max(80)).max(50).default([]),
    active: z.boolean().default(true),
  })
  .refine((p) => p.kind === "shipping" || p.value > 0, { message: "Indiquez la valeur de la réduction.", path: ["value"] })
  .refine((p) => p.kind !== "percent" || p.value <= 90, { message: "Une réduction supérieure à 90 % semble être une erreur.", path: ["value"] })
  .refine((p) => !p.startsOn || !p.endsOn || p.startsOn <= p.endsOn, { message: "La date de fin doit être après la date de début.", path: ["endsOn"] });
