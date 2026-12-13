/**
 * Aperçu des e-mails dans le navigateur (réservé à l'admin) :
 *   /admin/apercu-email?type=bienvenue | commande | magasin
 * Utilise la dernière commande enregistrée ; sans commande, un exemple construit avec le catalogue.
 */
import { getAdmin } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { orderCustomerEmail, orderShopEmail, welcomeEmail } from "@/lib/email/templates";
import { getOrder, type Order } from "@/lib/orders";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await getAdmin())) return new Response("Accès réservé", { status: 401 });
  const type = new URL(req.url).searchParams.get("type") ?? "commande";
  const store = await getStore();

  if (type === "bienvenue") return html(welcomeEmail(store, { name: "Yassine El Amrani", email: "client@exemple.ma" }).html);

  const db = await getDb();
  const [last] = await db.query<{ id: number }>(`SELECT id FROM orders ORDER BY id DESC LIMIT 1`);
  let order = last ? await getOrder(db.query, "id", last.id) : null;
  if (!order) {
    const { products } = await getCatalog();
    const items = products.filter((p) => p.images.length && p.price > 0).slice(0, 3).map((p, i) => ({ slug: p.slug, name: p.name, image: p.images[0], unitPrice: p.price, qty: i === 0 ? 2 : 1 }));
    const subtotal = items.reduce((a, i) => a + i.unitPrice * i.qty, 0);
    order = {
      id: 0, number: "C2611-00001", publicToken: "exemple-de-commande-0001", status: "nouvelle",
      customerName: "Yassine El Amrani", phone: "0612345678", email: "client@exemple.ma", customerId: null,
      city: "Témara", address: "Rue 12, Immeuble 4, Appartement 6", note: "Appeler avant de passer, merci.",
      zoneName: "Tamesna / Témara", subtotal, shipping: 20, total: subtotal + 20,
      createdAt: new Date().toISOString(), items, discount: 0, promoCode: null, adminNote: "", paidAt: null, returnedAt: null,
    } satisfies Order;
  }
  return html((type === "magasin" ? orderShopEmail : orderCustomerEmail)(store, order).html);
}

const html = (body: string) => new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
