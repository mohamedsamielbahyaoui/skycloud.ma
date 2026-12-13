import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { openLocalDb, type Db } from "@/lib/db";
import { setupDatabase } from "@/lib/db-setup";
import { getBlob, putBlob, deleteBlob } from "@/lib/media-store";
import { replaceEverywhere } from "@/lib/media";

const OLD = "/media/aaaaaaaaaaaaaaaaaaaaaaaa";
const NEW = "/media/bbbbbbbbbbbbbbbbbbbbbbbb";
let db: Db;

beforeAll(async () => {
  db = await openLocalDb();
  await setupDatabase(db, { quiet: true });
});
afterAll(async () => {
  await deleteBlob("cccccccccccccccccccccccc");
  fs.rmSync(path.join(process.cwd(), ".data", "media"), { recursive: true, force: true });
});

describe("médiathèque", () => {
  it("enregistre le fichier image et le relit à l'identique", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    await putBlob("cccccccccccccccccccccccc", bytes, "image/png");
    const back = new Uint8Array((await getBlob("cccccccccccccccccccccccc")) ?? new ArrayBuffer(0));
    expect(Array.from(back)).toEqual(Array.from(bytes));
  });

  it("remplace une photo partout où elle est utilisée (produits, images multiples, rayons)", async () => {
    await db.query(`INSERT INTO categories (slug, name, image) VALUES ('t-media', 'Média', $1)`, [OLD]);
    await db.query(
      `INSERT INTO products (slug, name, category, price_cents, images, extra) VALUES ('t-media-p', 'Photo test', 't-media', 1000, $1, $2)`,
      [[OLD, "https://exemple.invalid/autre.jpg"], { cutout: OLD }],
    );
    const n = await replaceEverywhere(db, OLD, NEW, {} as never);
    expect(n).toBe(3);
    const [p] = await db.query<{ images: string[]; extra: { cutout: string } }>(`SELECT images, extra FROM products WHERE slug = 't-media-p'`);
    expect(p.images).toEqual([NEW, "https://exemple.invalid/autre.jpg"]);
    expect(p.extra.cutout).toBe(NEW);
    const [c] = await db.query<{ image: string }>(`SELECT image FROM categories WHERE slug = 't-media'`);
    expect(c.image).toBe(NEW);
  });
});
