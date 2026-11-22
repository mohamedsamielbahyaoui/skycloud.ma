import { beforeAll, describe, expect, it } from "vitest";
import { openPglite, type Db } from "@/lib/db";
import { setupDatabase } from "@/lib/db-setup";
import { clearDemoSeed, countDemoSeed, exportDemoSeed, importDemoSeed, seedDemoOrders } from "@/lib/demo-orders";
import { salesStats } from "@/lib/analytics";

const zones = [
  { id: "local", name: "Rabat, Témara et Sala Al Jadida", fee: 30, freeAbove: null, delay: "" },
  { id: "maroc", name: "Autres villes du Maroc", fee: 50, freeAbove: null, delay: "" },
];
let db: Db;
const stockSum = async () => (await db.query<{ s: number }>(`SELECT coalesce(sum(stock),0)::int AS s FROM products`))[0].s;

beforeAll(async () => {
  db = await openPglite();
  await setupDatabase(db, { quiet: true });
});

describe("commandes de démonstration", () => {
  it("crée des commandes fictives cohérentes sans toucher au stock", async () => {
    const before = await stockSum();
    const n = await seedDemoOrders(db, zones, { count: 60, days: 90 });
    expect(n).toBe(60);
    expect(await countDemoSeed(db.query)).toBe(60);
    expect(await stockSum()).toBe(before);
    const rows = await db.query<{ is_demo: boolean; number: string | null; total_cents: number; subtotal_cents: number; shipping_cents: number; items: number; created_at: string }>(
      `SELECT o.is_demo, o.number, o.total_cents, o.subtotal_cents, o.shipping_cents, o.created_at,
              (SELECT coalesce(sum(i.unit_price_cents * i.qty), 0)::int FROM order_items i WHERE i.order_id = o.id) AS items
       FROM orders o`,
    );
    for (const r of rows) {
      expect(r.is_demo).toBe(true);
      expect(r.number).toMatch(/^C\d{4}-\d{5}$/);
      expect(r.items).toBe(r.subtotal_cents);
      expect(r.total_cents).toBe(r.subtotal_cents + r.shipping_cents);
      expect(new Date(r.created_at).getTime()).toBeLessThanOrEqual(Date.now());
    }
  });

  it("alimente les statistiques (courbe continue, carte de chaleur, comparaison)", async () => {
    const s = await salesStats(db.query, 30, { includeDemo: true });
    expect(s.series).toHaveLength(30);
    expect(s.heatmap).toHaveLength(7);
    expect(s.heatmap.flat().reduce((a, b) => a + b, 0)).toBe(s.kpis.orders);
    const year = await salesStats(db.query, 365, { includeDemo: true });
    expect(year.granularity).toBe("week");
    expect(year.series.reduce((a, p) => a + p.orders, 0)).toBe(year.byDay.reduce((a, d) => a + d.orders, 0));
  });

  it("exporte puis recharge un instantané identique (aller-retour)", async () => {
    const snap = await exportDemoSeed(db.query);
    expect(snap).toHaveLength(60);
    const before = await stockSum();
    expect(await importDemoSeed(db, snap, { replace: true })).toBe(60);
    expect(await stockSum()).toBe(before);
    const again = await exportDemoSeed(db.query);
    // Les numéros changent (nouveaux identifiants) ; tout le reste doit être identique
    const strip = (s: typeof snap) => s.map((o) => ({ ...o, number: "" }));
    expect(strip(again)).toEqual(strip(snap));
  });

  it("supprime uniquement les commandes générées", async () => {
    await db.query(
      `INSERT INTO orders (public_token, customer_name, phone, city, address, zone_id, zone_name, subtotal_cents, shipping_cents, total_cents, is_demo)
       VALUES ('tok-reelle', 'Client', '0612345678', 'Rabat', 'Rue', 'local', 'Rabat', 1000, 3000, 4000, true)`,
    );
    expect(await clearDemoSeed(db)).toBe(60);
    const [{ n }] = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM orders`);
    expect(n).toBe(1);
  });
});
