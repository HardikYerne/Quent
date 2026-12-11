import "server-only";
import { del, put } from "@vercel/blob";
import type { Db } from "mongodb";
import { HttpError, randomToken } from "./auth";

/**
 * Vercel Blob storage. Files are checked by their real bytes (magic numbers), not the name the
 * browser sends, and anything that could run script in a browser (HTML, SVG, JS…) is refused.
 */

export type Purpose = "cover" | "avatar" | "note" | "chat";

const MAX: Record<Purpose, number> = { cover: 4 * 1024 * 1024, avatar: 2 * 1024 * 1024, note: 4 * 1024 * 1024, chat: 4 * 1024 * 1024 };

const IMAGE_SIGS: { type: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { type: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: "image/png", ext: "png", test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { type: "image/gif", ext: "gif", test: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  {
    type: "image/webp",
    ext: "webp",
    test: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
];

/** Non-image attachments allowed in notes. */
const FILE_SIGS: { type: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { type: "application/pdf", ext: "pdf", test: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 },
  { type: "application/zip", ext: "zip", test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 },
  { type: "video/mp4", ext: "mp4", test: (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 },
  { type: "audio/mpeg", ext: "mp3", test: (b) => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
];

const TEXT_EXT = new Set(["txt", "md", "csv", "json", "log", "yml", "yaml", "py", "ts", "tsx", "js", "jsx", "java", "c", "cpp", "go", "rs", "sql", "sh", "toml"]);

function looksLikeText(b: Uint8Array): boolean {
  const n = Math.min(b.length, 4096);
  for (let i = 0; i < n; i++) if (b[i] === 0) return false;
  const head = new TextDecoder().decode(b.slice(0, 512)).trimStart().toLowerCase();
  // never store anything a browser could treat as a document
  return !/^(<!doctype|<html|<svg|<\?xml|<script)/.test(head);
}

export type Detected = { type: string; ext: string; kind: "image" | "file" };

export function detect(bytes: Uint8Array, filename: string, purpose: Purpose): Detected {
  const img = IMAGE_SIGS.find((s) => s.test(bytes));
  if (img) return { type: img.type, ext: img.ext, kind: "image" };
  if (purpose !== "note" && purpose !== "chat") throw new HttpError(415, "Only JPEG, PNG, WebP or GIF images are allowed.");
  const f = FILE_SIGS.find((s) => s.test(bytes));
  if (f) return { type: f.type, ext: f.ext, kind: "file" };
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (TEXT_EXT.has(ext) && looksLikeText(bytes)) return { type: "text/plain; charset=utf-8", ext, kind: "file" };
  throw new HttpError(415, "This file type isn't allowed. Send images, PDF, ZIP, MP4, MP3 or text/code files.");
}

export async function storeUpload(db: Db, owner: string, file: File, purpose: Purpose) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new HttpError(503, "File storage is not configured (BLOB_READ_WRITE_TOKEN).");
  }
  if (file.size === 0) throw new HttpError(400, "Empty file");
  if (file.size > MAX[purpose]) throw new HttpError(413, `File too large (max ${MAX[purpose] / 1024 / 1024} MB).`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const d = detect(bytes, file.name, purpose);
  const folder = purpose === "avatar" ? "avatars" : purpose === "cover" ? "covers" : purpose === "chat" ? "chat" : "notes";
  const blob = await put(`${folder}/${owner}/${randomToken(9)}.${d.ext}`, Buffer.from(bytes), {
    access: "public",
    contentType: d.type,
    addRandomSuffix: true,
  });
  const name = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || `file.${d.ext}`;
  const uploadId = randomToken(12);
  await db.collection("uploads").insertOne({
    _id: uploadId as never,
    owner,
    purpose,
    url: blob.url,
    pathname: blob.pathname,
    name,
    size: file.size,
    type: d.type,
    createdAt: new Date(),
  });
  return { id: uploadId, url: blob.url, name, size: file.size, type: d.type, kind: d.kind };
}

/**
 * Delete stored files. Only files recorded in `uploads` for this owner are removed, so a user
 * can't delete someone else's file by pointing at its URL. Pass owner = null for admin cleanup.
 */
export async function removeBlobs(db: Db, owner: string | null, urls: (string | undefined)[]) {
  const wanted = urls.filter((u): u is string => Boolean(u));
  if (!wanted.length) return;
  const rows = await db
    .collection("uploads")
    .find(owner ? { owner, url: { $in: wanted } } : { url: { $in: wanted } }, { projection: { url: 1 } })
    .toArray();
  const ours = rows.map((r) => r.url as string);
  if (!ours.length) return;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      await del(ours);
    } catch (err) {
      console.error("[blob] delete failed", err);
    }
  }
  await db.collection("uploads").deleteMany({ url: { $in: ours } });
}
