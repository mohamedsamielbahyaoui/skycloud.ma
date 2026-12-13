/**
 * Écrit les 3 e-mails en HTML dans .data/apercu-emails/ pour les relire dans un navigateur.
 *   npx tsx scripts/apercu-emails.ts
 * Les images pointent vers le site en ligne (domaine de la boutique).
 */
import fs from "node:fs";
import path from "node:path";
import { storeConfig } from "../config/store.config";
import { mergeSettings } from "../src/lib/store-pure";
import type { Store } from "../src/lib/store";
import productsSeed from "../catalog/data/products.json";
import { orderCustomerEmail, orderShopEmail, welcomeEmail } from "../src/lib/email/templates";
import type { Order } from "../src/lib/orders";

async function main() {
  // Réglages de départ (config/store.overrides.json), sans la base
  const store: Store = { ...mergeSettings({}), currency: storeConfig.currency, domain: storeConfig.domain };
  const products = productsSeed as unknown as { slug: string; name: string; images: string[]; price: number; promoPrice: number | null }[];
  const pick = ["redragon-luna-h540", "samsung-chargeur-50w-duo", "tp-link-archer-ax53"];
  const chosen = pick.map((s) => products.find((p) => p.slug === s)).filter((p) => !!p);
  const items = (chosen.length ? chosen : products.slice(0, 3)).map((p, i) => ({ slug: p.slug, name: p.name, image: p.images[0] ?? null, unitPrice: p.promoPrice ?? p.price, qty: i === 1 ? 2 : 1 }));
  const subtotal = items.reduce((a, i) => a + i.unitPrice * i.qty, 0);
  const zone = store.commerce.shippingZones[0];
  const order: Order = {
    id: 12, number: "C2611-00012", publicToken: "exemple-de-commande-0001", status: "nouvelle",
    customerName: "Yassine El Amrani", phone: "0612345678", email: "client@exemple.ma", customerId: null,
    city: "Témara", address: "Rue 12, Immeuble 4, Appartement 6", note: "Appeler avant de passer, merci.",
    zoneName: zone?.name ?? "Tamesna / Témara", subtotal, shipping: zone?.fee ?? 20, total: subtotal + (zone?.fee ?? 20),
    createdAt: new Date().toISOString(), items, discount: 0, promoCode: null, adminNote: "", paidAt: null, returnedAt: null,
  };
  const out = path.join(process.cwd(), ".data", "apercu-emails");
  fs.mkdirSync(out, { recursive: true });
  const files = {
    "1-bienvenue.html": welcomeEmail(store, { name: order.customerName, email: "client@exemple.ma" }),
    "2-commande-client.html": orderCustomerEmail(store, order),
    "3-commande-magasin.html": orderShopEmail(store, order),
  };
  for (const [f, e] of Object.entries(files)) {
    fs.writeFileSync(path.join(out, f), e.html);
    console.log(`${f}  |  ${e.subject}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
