/** Chiffres de vente sur une période (tableau de bord et page Statistiques). Les commandes annulées ne comptent pas dans le chiffre d'affaires. */
import { fromCents, type Query } from "./db";

const TZ = "Africa/Casablanca";

export async function salesStats(q: Query, days: number) {
  const since = `now() - interval '${Math.max(1, Math.min(days, 730)) | 0} days'`;
  const [k] = await q<{ orders: number; cancelled: number; pending: number; confirmed: number; revenue: number; discount: number; unpaid: number; unpaid_n: number }>(
    `SELECT count(*)::int AS orders,
            count(*) FILTER (WHERE status = 'annulee')::int AS cancelled,
            count(*) FILTER (WHERE status = 'nouvelle')::int AS pending,
            count(*) FILTER (WHERE status IN ('confirmee','expediee','livree'))::int AS confirmed,
            coalesce(sum(total_cents) FILTER (WHERE status <> 'annulee' AND returned_at IS NULL), 0)::bigint AS revenue,
            coalesce(sum(discount_cents) FILTER (WHERE status <> 'annulee'), 0)::bigint AS discount,
            (SELECT coalesce(sum(total_cents), 0)::bigint FROM orders WHERE status IN ('expediee','livree') AND paid_at IS NULL AND returned_at IS NULL AND NOT is_demo) AS unpaid,
            (SELECT count(*)::int FROM orders WHERE status IN ('expediee','livree') AND paid_at IS NULL AND returned_at IS NULL AND NOT is_demo) AS unpaid_n
     FROM orders WHERE created_at >= ${since}`,
  );
  const valid = k.orders - k.cancelled;
  const decided = k.orders - k.pending;
  const kpis = {
    orders: k.orders,
    revenue: fromCents(Number(k.revenue)),
    avgBasket: valid ? fromCents(Number(k.revenue)) / valid : 0,
    cancelRate: k.orders ? k.cancelled / k.orders : 0,
    confirmRate: decided ? k.confirmed / decided : 0,
    discount: fromCents(Number(k.discount)),
    unpaid: fromCents(Number(k.unpaid)),
    unpaidCount: k.unpaid_n,
  };

  const live = `o.created_at >= ${since.replace("now()", "now()")} AND o.status <> 'annulee'`;
  const [byDay, byCategory, byBrand, byHour, byWeekday, byStatus, byCity, best] = await Promise.all([
    q<{ d: string; n: number; c: number }>(
      `SELECT to_char(date_trunc('day', created_at AT TIME ZONE '${TZ}'), 'YYYY-MM-DD') AS d, count(*)::int AS n, coalesce(sum(total_cents),0)::bigint AS c
       FROM orders o WHERE ${live} GROUP BY 1 ORDER BY 1`,
    ),
    q<{ k: string; c: number; n: number }>(
      `SELECT coalesce(cat.name, p.category, 'Autre') AS k, sum(i.unit_price_cents * i.qty)::bigint AS c, sum(i.qty)::int AS n
       FROM order_items i JOIN orders o ON o.id = i.order_id LEFT JOIN products p ON p.id = i.product_id LEFT JOIN categories cat ON cat.slug = p.category
       WHERE ${live} GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
    ),
    q<{ k: string; c: number; n: number }>(
      `SELECT coalesce(b.name, nullif(p.brand, ''), 'Autre') AS k, sum(i.unit_price_cents * i.qty)::bigint AS c, sum(i.qty)::int AS n
       FROM order_items i JOIN orders o ON o.id = i.order_id LEFT JOIN products p ON p.id = i.product_id LEFT JOIN brands b ON b.slug = p.brand
       WHERE ${live} GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
    ),
    q<{ h: number; n: number }>(`SELECT extract(hour FROM created_at AT TIME ZONE '${TZ}')::int AS h, count(*)::int AS n FROM orders o WHERE o.created_at >= ${since} GROUP BY 1`),
    q<{ d: number; n: number }>(`SELECT extract(isodow FROM created_at AT TIME ZONE '${TZ}')::int AS d, count(*)::int AS n FROM orders o WHERE o.created_at >= ${since} GROUP BY 1`),
    q<{ s: string; n: number }>(`SELECT status AS s, count(*)::int AS n FROM orders o WHERE o.created_at >= ${since} GROUP BY 1`),
    q<{ k: string; n: number }>(
      `SELECT CASE WHEN city = '' THEN 'Retrait en magasin' ELSE initcap(lower(trim(city))) END AS k, count(*)::int AS n
       FROM orders o WHERE ${live} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
    ),
    q<{ slug: string; name: string; image: string | null; n: number; c: number }>(
      `SELECT i.slug, max(i.name) AS name, max(i.image) AS image, sum(i.qty)::int AS n, sum(i.unit_price_cents * i.qty)::bigint AS c
       FROM order_items i JOIN orders o ON o.id = i.order_id WHERE ${live} GROUP BY i.slug ORDER BY n DESC, c DESC LIMIT 6`,
    ),
  ]);
  return {
    kpis,
    byDay: byDay.map((r) => ({ day: r.d, orders: r.n, revenue: fromCents(Number(r.c)) })),
    byCategory: byCategory.map((r) => ({ label: r.k, value: fromCents(Number(r.c)), qty: r.n })),
    byBrand: byBrand.map((r) => ({ label: r.k, value: fromCents(Number(r.c)), qty: r.n })),
    byHour: Array.from({ length: 24 }, (_, h) => byHour.find((r) => r.h === h)?.n ?? 0),
    byWeekday: Array.from({ length: 7 }, (_, d) => byWeekday.find((r) => r.d === d + 1)?.n ?? 0),
    byStatus: Object.fromEntries(byStatus.map((r) => [r.s, r.n])) as Record<string, number>,
    byCity: byCity.map((r) => ({ label: r.k, value: r.n })),
    best: best.map((r) => ({ slug: r.slug, name: r.name, image: r.image, qty: r.n, revenue: fromCents(Number(r.c)) })),
  };
}

export const PERIODS = [
  [7, "7 jours"],
  [30, "30 jours"],
  [90, "3 mois"],
  [365, "12 mois"],
] as const;
export const periodOf = (v?: string) => (PERIODS.some(([d]) => String(d) === v) ? Number(v) : 30);
