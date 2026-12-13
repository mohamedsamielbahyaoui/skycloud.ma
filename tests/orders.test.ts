import { beforeAll, describe, expect, it } from "vitest";
import { openLocalDb, type Db } from "@/lib/db";
import { setupDatabase } from "@/lib/db-setup";
import { createOrder, getOrder, OrderError, setOrderStatus } from "@/lib/orders";
import { checkoutSchema } from "@/lib/validation";

const zones = [
  { id: "local", name: "Rabat", fee: 30, freeAbove: null, delay: "" },
  { id: "maroc", name: "Maroc", fee: 50, freeAbove: 1000, delay: "" },
];
const ctx = { zones };
const base = { acceptCgv: true as const, name: "Client Test", phone: "06 12 34 56 78", city: "Rabat", address: "12 rue de l'Exemple", zoneId: "local" };
const order = (items: { slug: string; qty: number }[], extra = {}) => checkoutSchema.parse({ ...base, ...extra, items });

let db: Db;
const stock = async (slug: string) => (await db.query<{ stock: number }>(`SELECT stock FROM products WHERE slug=$1`, [slug]))[0].stock;

// Produits de test : le test ne dépend pas du catalogue de la boutique
const FIXTURES: [string, number, number][] = [
  ["t-casque", 479, 8],
  ["t-montre", 4199, 3],
  ["t-ecouteurs", 499, 5],
  ["t-chargeur", 99, 9],
  ["t-cable", 89, 9],
  ["t-buds", 199, 9],
];

beforeAll(async () => {
  db = await openLocalDb();
  await setupDatabase(db, { quiet: true });
  await db.query(`INSERT INTO categories (slug, name) VALUES ('t-rayon', 'Rayon de test')`);
  for (const [slug, price, stock] of FIXTURES) {
    await db.query(`INSERT INTO products (slug, name, category, price_cents, stock) VALUES ($1, $2, 't-rayon', $3, $4)`, [slug, `Produit ${slug}`, price * 100, stock]);
  }
});

describe("commandes", () => {
  it("prépare la base (tables et produits de test)", async () => {
    const [{ n }] = await db.query<{ n: number }>(`SELECT count(*) AS n FROM products WHERE category = 't-rayon'`);
    expect(n).toBe(FIXTURES.length);
  });

  it("calcule le total avec les prix de la base et décrémente le stock", async () => {
    const before = await stock("t-casque");
    const o = await createOrder(db, order([{ slug: "t-casque", qty: 2 }]), ctx);
    expect(o.subtotal).toBe(958); // 2 × 479 DH
    expect(o.shipping).toBe(30);
    expect(o.total).toBe(988);
    expect(o.phone).toBe("0612345678");
    expect(o.number).toMatch(/^C\d{4}-\d{5}$/);
    // Colonne historique is_demo : toujours à 0 (valeur par défaut)
    const [{ is_demo }] = await db.query<{ is_demo: boolean }>(`SELECT is_demo FROM orders WHERE id = $1`, [o.id]);
    expect(is_demo).toBe(false);
    expect(o.status).toBe("nouvelle");
    expect(await stock("t-casque")).toBe(before - 2);
  });

  it("ne crée qu'une commande quand la même demande arrive deux fois", async () => {
    const before = await stock("t-casque");
    const input = { ...order([{ slug: "t-casque", qty: 1 }]), requestId: "demande-test-0000000001" };
    const [a, b] = [await createOrder(db, input, ctx), await createOrder(db, input, ctx)];
    expect(b.id).toBe(a.id);
    expect(await stock("t-casque")).toBe(before - 1);
  });

  it("retrait en magasin : ni zone ni adresse, aucun frais", async () => {
    const input = checkoutSchema.parse({ ...base, mode: "retrait", zoneId: "", city: "", address: "", items: [{ slug: "t-casque", qty: 1 }] });
    await expect(createOrder(db, input, ctx)).rejects.toBeInstanceOf(OrderError); // non proposé par défaut
    const o = await createOrder(db, input, { ...ctx, storePickup: true });
    expect(o.shipping).toBe(0);
    expect(o.zoneName).toBe("Retrait en magasin");
  });
  it("applique la livraison offerte au-dessus du seuil", async () => {
    const o = await createOrder(db, order([{ slug: "t-montre", qty: 1 }], { zoneId: "maroc" }), ctx);
    expect(o.shipping).toBe(0);
    expect(o.total).toBe(4199);
  });

  it("utilise le prix promo quand il existe", async () => {
    await db.query(`UPDATE products SET promo_cents = 39900 WHERE slug = 't-ecouteurs'`);
    const o = await createOrder(db, order([{ slug: "t-ecouteurs", qty: 1 }]), ctx);
    expect(o.subtotal).toBe(399);
  });

  it("refuse une commande au-delà du stock et n'enregistre rien", async () => {
    await db.query(`UPDATE products SET stock = 1 WHERE slug = 't-chargeur'`);
    const jbl = await stock("t-casque");
    const [{ n: before }] = await db.query<{ n: number }>(`SELECT count(*) AS n FROM orders`);
    await expect(
      createOrder(db, order([{ slug: "t-casque", qty: 1 }, { slug: "t-chargeur", qty: 2 }]), ctx),
    ).rejects.toMatchObject({ code: "stock" });
    const [{ n: after }] = await db.query<{ n: number }>(`SELECT count(*) AS n FROM orders`);
    expect(after).toBe(before);
    expect(await stock("t-casque")).toBe(jbl); // transaction annulée en entier
    expect(await stock("t-chargeur")).toBe(1);
  });

  it("refuse un produit inconnu, désactivé ou une zone inconnue", async () => {
    await expect(createOrder(db, order([{ slug: "inexistant", qty: 1 }]), ctx)).rejects.toBeInstanceOf(OrderError);
    await db.query(`UPDATE products SET active = false WHERE slug = 't-cable'`);
    await expect(createOrder(db, order([{ slug: "t-cable", qty: 1 }]), ctx)).rejects.toMatchObject({ code: "unavailable" });
    await expect(createOrder(db, order([{ slug: "t-casque", qty: 1 }], { zoneId: "mars" }), ctx)).rejects.toMatchObject({ code: "zone" });
  });

  it("remet le stock à l'annulation et le reprend à la réactivation", async () => {
    const before = await stock("t-buds");
    const o = await createOrder(db, order([{ slug: "t-buds", qty: 3 }]), ctx);
    expect(await stock("t-buds")).toBe(before - 3);
    await setOrderStatus(db, o.id, "annulee");
    expect(await stock("t-buds")).toBe(before);
    await setOrderStatus(db, o.id, "confirmee");
    expect(await stock("t-buds")).toBe(before - 3);
    expect((await getOrder(db.query, "token", o.publicToken))?.status).toBe("confirmee");
  });
});

describe("validation du formulaire de commande", () => {
  const items = [{ slug: "x", qty: 1 }];
  it("normalise les téléphones marocains", () => {
    for (const p of ["0612345678", "06 12 34 56 78", "+212 612-345-678", "00212612345678", "212712345678"]) {
      expect(checkoutSchema.parse({ ...base, phone: p, items }).phone).toMatch(/^0[5-7]\d{8}$/);
    }
  });
  it("exige l'acceptation des conditions de vente", () => {
    expect(checkoutSchema.safeParse({ ...base, acceptCgv: false, items }).success).toBe(false);
  });
  it("rejette les saisies invalides", () => {
    expect(checkoutSchema.safeParse({ ...base, phone: "12345", items }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, name: "A", items }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, items: [] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, items: [{ slug: "x", qty: 0 }] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, items: [{ slug: "x", qty: 1000 }] }).success).toBe(false);
  });
});
