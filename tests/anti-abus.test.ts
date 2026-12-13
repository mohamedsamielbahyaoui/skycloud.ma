import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/client-ip";
import { MAX_LINES, MAX_QTY_PER_LINE, MAX_UNITS } from "@/lib/order-limits";
import { checkoutSchema } from "@/lib/validation";

const order = (items: { slug: string; qty: number }[]) => ({
  name: "Client Test",
  phone: "0612345678",
  mode: "retrait",
  acceptCgv: true,
  items,
});

describe("adresse IP des limites anti-abus", () => {
  it("prend l'adresse fournie par Cloudflare, impossible à falsifier", () => {
    const h = new Headers({ "cf-connecting-ip": "196.1.2.3", "x-forwarded-for": "1.1.1.1, 196.1.2.3" });
    expect(clientIp(h)).toBe("196.1.2.3");
  });
  it("se replie sur x-forwarded-for hors Cloudflare (développement local)", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "10.0.0.1, 10.0.0.2" }))).toBe("10.0.0.1");
    expect(clientIp(new Headers())).toBe("");
  });
});

describe("plafonds d'une commande en ligne", () => {
  it("accepte une commande normale", () => {
    expect(checkoutSchema.safeParse(order([{ slug: "a", qty: MAX_QTY_PER_LINE }, { slug: "b", qty: 2 }])).success).toBe(true);
  });
  it(`refuse plus de ${MAX_QTY_PER_LINE} pièces d'un même article`, () => {
    expect(checkoutSchema.safeParse(order([{ slug: "a", qty: MAX_QTY_PER_LINE + 1 }])).success).toBe(false);
  });
  it(`refuse plus de ${MAX_UNITS} pièces au total`, () => {
    const items = Array.from({ length: 4 }, (_, i) => ({ slug: `p${i}`, qty: MAX_QTY_PER_LINE }));
    const r = checkoutSchema.safeParse(order(items));
    expect(r.success).toBe(false);
    expect(r.success ? "" : r.error.issues.find((i) => i.path[0] === "items")?.message).toMatch(/devis/);
  });
  it(`refuse plus de ${MAX_LINES} articles différents`, () => {
    const items = Array.from({ length: MAX_LINES + 1 }, (_, i) => ({ slug: `p${i}`, qty: 1 }));
    expect(checkoutSchema.safeParse(order(items)).success).toBe(false);
  });
});
