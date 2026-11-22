/** Chiffres de vente sur une période (tableau de bord et page Statistiques). Les commandes annulées ne comptent pas dans le chiffre d'affaires. */
import { fromCents, type Query } from "./db";

const TZ = "Africa/Casablanca";
const DAY = 86400000;

/** Date du jour au Maroc, AAAA-MM-JJ. */
const dayKey = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const short = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

export type SeriesPoint = { key: string; label: string; revenue: number; orders: number };

async function periodKpis(q: Query, from: string, to: string, demo: string) {
  const [k] = await q<{ orders: number; cancelled: number; pending: number; confirmed: number; revenue: number; discount: number }>(
    `SELECT count(*)::int AS orders,
            count(*) FILTER (WHERE status = 'annulee')::int AS cancelled,
            count(*) FILTER (WHERE status = 'nouvelle')::int AS pending,
            count(*) FILTER (WHERE status IN ('confirmee','expediee','livree'))::int AS confirmed,
            coalesce(sum(total_cents) FILTER (WHERE status <> 'annulee' AND returned_at IS NULL), 0)::bigint AS revenue,
            coalesce(sum(discount_cents) FILTER (WHERE status <> 'annulee'), 0)::bigint AS discount
     FROM orders WHERE created_at >= ${from} AND created_at < ${to}${demo}`,
  );
  const valid = k.orders - k.cancelled;
  const decided = k.orders - k.pending;
  return {
    orders: k.orders,
    revenue: fromCents(Number(k.revenue)),
    avgBasket: valid ? fromCents(Number(k.revenue)) / valid : 0,
    cancelRate: k.orders ? k.cancelled / k.orders : 0,
    confirmRate: decided ? k.confirmed / decided : 0,
    discount: fromCents(Number(k.discount)),
  };
}

/**
 * @param includeDemo compter les commandes de démonstration (boutique en mode démo) ; sinon elles sont ignorées
 *                    dans les montants « à encaisser ».
 */
export async function salesStats(q: Query, days: number, opts: { includeDemo?: boolean } = {}) {
  const n = Math.max(1, Math.min(days, 730)) | 0;
  const since = `now() - interval '${n} days'`;
  const demoUnpaid = opts.includeDemo ? "" : " AND NOT is_demo";
  const [cur, prev, [u]] = await Promise.all([
    periodKpis(q, since, "now()", ""),
    periodKpis(q, `now() - interval '${n * 2} days'`, since, ""),
    q<{ unpaid: number; unpaid_n: number }>(
      `SELECT coalesce(sum(total_cents), 0)::bigint AS unpaid, count(*)::int AS unpaid_n
       FROM orders WHERE status IN ('expediee','livree') AND paid_at IS NULL AND returned_at IS NULL${demoUnpaid}`,
    ),
  ]);
  const kpis = { ...cur, unpaid: fromCents(Number(u.unpaid)), unpaidCount: u.unpaid_n };

  const live = `o.created_at >= ${since} AND o.status <> 'annulee'`;
  const [byDay, byCategory, byBrand, heat, byStatus, byCity, best, byZone] = await Promise.all([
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
    q<{ d: number; h: number; n: number }>(
      `SELECT extract(isodow FROM created_at AT TIME ZONE '${TZ}')::int AS d, extract(hour FROM created_at AT TIME ZONE '${TZ}')::int AS h, count(*)::int AS n
       FROM orders o WHERE o.created_at >= ${since} GROUP BY 1, 2`,
    ),
    q<{ s: string; n: number }>(`SELECT status AS s, count(*)::int AS n FROM orders o WHERE o.created_at >= ${since} GROUP BY 1`),
    q<{ k: string; n: number }>(
      `SELECT CASE WHEN city = '' THEN 'Retrait en magasin' ELSE initcap(lower(trim(city))) END AS k, count(*)::int AS n
       FROM orders o WHERE ${live} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
    ),
    q<{ slug: string; name: string; image: string | null; n: number; c: number }>(
      `SELECT i.slug, max(i.name) AS name, max(i.image) AS image, sum(i.qty)::int AS n, sum(i.unit_price_cents * i.qty)::bigint AS c
       FROM order_items i JOIN orders o ON o.id = i.order_id WHERE ${live} GROUP BY i.slug ORDER BY n DESC, c DESC LIMIT 6`,
    ),
    q<{ k: string; n: number }>(`SELECT zone_name AS k, count(*)::int AS n FROM orders o WHERE ${live} GROUP BY 1 ORDER BY 2 DESC LIMIT 6`),
  ]);

  // Série continue : un point par jour (jours sans commande à 0), regroupée par semaine au-delà d'un mois
  const found = new Map(byDay.map((r) => [r.d, r]));
  const now = Date.now();
  const daily: SeriesPoint[] = Array.from({ length: n }, (_, i) => {
    const key = dayKey(now - (n - 1 - i) * DAY);
    const r = found.get(key);
    return { key, label: short(key), revenue: r ? fromCents(Number(r.c)) : 0, orders: r?.n ?? 0 };
  });
  const series: SeriesPoint[] =
    n <= 31
      ? daily
      : // Paquets de 7 jours qui se terminent aujourd'hui
        Array.from({ length: Math.ceil(n / 7) }, (_, w) => daily.slice(Math.max(0, n - (Math.ceil(n / 7) - w) * 7), n - (Math.ceil(n / 7) - w - 1) * 7))
          .filter((chunk) => chunk.length)
          .map((chunk) => ({
            key: chunk[0].key,
            label: `sem. du ${chunk[0].label}`,
            revenue: chunk.reduce((s, x) => s + x.revenue, 0),
            orders: chunk.reduce((s, x) => s + x.orders, 0),
          }));

  // Carte de chaleur : 7 jours (lundi → dimanche) × 24 heures
  const heatmap = Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => heat.find((r) => r.d === d + 1 && r.h === h)?.n ?? 0));

  return {
    kpis,
    prev,
    granularity: n <= 31 ? ("day" as const) : ("week" as const),
    series,
    byDay: byDay.map((r) => ({ day: r.d, orders: r.n, revenue: fromCents(Number(r.c)) })),
    byCategory: byCategory.map((r) => ({ label: r.k, value: fromCents(Number(r.c)), qty: r.n })),
    byBrand: byBrand.map((r) => ({ label: r.k, value: fromCents(Number(r.c)), qty: r.n })),
    heatmap,
    byHour: Array.from({ length: 24 }, (_, h) => heatmap.reduce((s, row) => s + row[h], 0)),
    byWeekday: heatmap.map((row) => row.reduce((s, v) => s + v, 0)),
    byStatus: Object.fromEntries(byStatus.map((r) => [r.s, r.n])) as Record<string, number>,
    byCity: byCity.map((r) => ({ label: r.k, value: r.n })),
    byZone: byZone.map((r) => ({ label: r.k, value: r.n })),
    best: best.map((r) => ({ slug: r.slug, name: r.name, image: r.image, qty: r.n, revenue: fromCents(Number(r.c)) })),
  };
}

/** Variation relative entre deux périodes (null si la période précédente est vide). */
export const delta = (cur: number, prev: number) => (prev > 0 ? (cur - prev) / prev : null);

/** Les 12 derniers points d'une série (mini-courbe des tuiles). */
export const spark = (values: number[]) => values.slice(-12);

export const PERIODS = [
  [7, "7 jours"],
  [30, "30 jours"],
  [90, "3 mois"],
  [365, "12 mois"],
] as const;
export const periodOf = (v?: string) => (PERIODS.some(([d]) => String(d) === v) ? Number(v) : 30);
