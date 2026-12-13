/**
 * Stockage des fichiers images.
 *  - Cloudflare : table D1 « media_blobs » (aucun abonnement requis). Si un bucket R2 « MEDIA » est lié, il est utilisé à la place.
 *  - Développement : dossier ./.data/media.
 * Les métadonnées (type, taille) sont dans la table media.
 */
import fs from "node:fs";
import path from "node:path";
import { getDb, onWorkers } from "./db";

type R2Like = {
  put: (key: string, value: Uint8Array, opts?: unknown) => Promise<unknown>;
  get: (key: string) => Promise<{ arrayBuffer: () => Promise<ArrayBuffer> } | null>;
  delete: (key: string) => Promise<void>;
};

async function bucket(): Promise<R2Like | null> {
  if (!onWorkers) return null;
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  return (env as unknown as { MEDIA?: R2Like }).MEDIA ?? null;
}

const localDir = () => path.join(process.cwd(), ".data", "media");
const toBase64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

export async function putBlob(id: string, bytes: Uint8Array, mime: string) {
  if (onWorkers) {
    const b = await bucket();
    if (b) {
      await b.put(`media/${id}`, bytes, { httpMetadata: { contentType: mime } });
      return;
    }
    await (await getDb()).query(`INSERT INTO media_blobs (id, data) VALUES ($1, $2)`, [id, toBase64(bytes)]);
    return;
  }
  fs.mkdirSync(localDir(), { recursive: true });
  fs.writeFileSync(path.join(localDir(), id), bytes);
}

export async function getBlob(id: string): Promise<ArrayBuffer | null> {
  if (onWorkers) {
    const b = await bucket();
    if (b) {
      const obj = await b.get(`media/${id}`);
      return obj ? obj.arrayBuffer() : null;
    }
    const [row] = await (await getDb()).query<{ data: string }>(`SELECT data FROM media_blobs WHERE id = $1`, [id]);
    if (!row) return null;
    const buf = Buffer.from(row.data, "base64");
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  }
  const file = path.join(localDir(), id);
  if (!fs.existsSync(file)) return null;
  const buf = fs.readFileSync(file);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

export async function deleteBlob(id: string) {
  if (onWorkers) {
    const b = await bucket();
    if (b) return b.delete(`media/${id}`);
    await (await getDb()).query(`DELETE FROM media_blobs WHERE id = $1`, [id]);
    return;
  }
  const file = path.join(localDir(), id);
  if (fs.existsSync(file)) fs.rmSync(file);
}
