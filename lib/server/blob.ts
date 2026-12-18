
import "server-only";

import { del, put } from "@vercel/blob";
import type { Db } from "mongodb";
import { HttpError, randomToken } from "./auth";

/**
 * Vercel Blob credentials, read at request time. Either:
 * - a store ID (BLOB_STORE_ID, or <PREFIX>_BLOB_STORE_ID as Vercel names it for a store connected with a prefix).
 *   The SDK signs in with Vercel OIDC: automatic on Vercel; locally it needs VERCEL_OIDC_TOKEN from `vercel env pull`
 *   (that token expires after about 12 hours: pull again); or
 * - a read-write token (BLOB_READ_WRITE_TOKEN, or <PREFIX>_BLOB_READ_WRITE_TOKEN), starting with vercel_blob_rw_.
 */
const clean = (v: string | undefined) => v?.trim().replace(/^["']|["']$/g, "").trim() ?? "";
const envNamed = (suffix: string) =>
  [suffix, ...Object.keys(process.env).filter((k) => k.endsWith(`_${suffix}`)).sort()]
    .map((name) => ({ name, value: clean(process.env[name]) }))
    .filter((t) => t.value);

function blobAuth(): { token: string } | { storeId: string } {
  const tokens = envNamed("BLOB_READ_WRITE_TOKEN");
  const token = tokens.find((t) => t.value.startsWith("vercel_blob_rw_"));
  if (token) return { token: token.value };

  const store = envNamed("BLOB_STORE_ID").find((t) => t.value.startsWith("store_"));
  const onVercel = Boolean(process.env.VERCEL);
  if (store && (onVercel || clean(process.env.VERCEL_OIDC_TOKEN))) return { storeId: store.value };

  if (store) {
    throw new HttpError(
      503,
      "File storage: the Blob store ID is set, but there's no Vercel sign-in token on this computer. Run \"vercel env pull .env.local\" (it adds VERCEL_OIDC_TOKEN, valid for about 12 hours) and restart the server.",
    );
  }
  if ([...tokens, ...envNamed("BLOB_STORE_ID")].some((t) => t.value === "[SENSITIVE]")) {
    throw new HttpError(
      503,
      "File storage: the Blob setting holds the placeholder \"[SENSITIVE]\" (Vercel doesn't download sensitive values). Paste the real value from your Vercel Blob store.",
    );
  }
  throw new HttpError(
    503,
    tokens.length
      ? `File storage: ${tokens[0].name} isn't a Vercel Blob token (it should start with vercel_blob_rw_).`
      : "File storage is not configured: set BLOB_STORE_ID (store_…) or BLOB_READ_WRITE_TOKEN (vercel_blob_rw_…) on the server, then restart it (on Vercel: redeploy).",
  );
}

export type Purpose = "cover" | "avatar" | "note" | "chat";

const MAX: Record<Purpose, number> = {
  cover: 4 * 1024 * 1024,
  avatar: 2 * 1024 * 1024,
  note: 4 * 1024 * 1024,
  chat: 4 * 1024 * 1024,
};

const IMAGE_SIGS: {
  type: string;
  ext: string;
  test: (b: Uint8Array) => boolean;
}[] = [
  {
    type: "image/jpeg",
    ext: "jpg",
    test: (b) =>
      b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    type: "image/png",
    ext: "png",
    test: (b) =>
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47,
  },
  {
    type: "image/gif",
    ext: "gif",
    test: (b) =>
      b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46,
  },
  {
    type: "image/webp",
    ext: "webp",
    test: (b) =>
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 &&
      b[8] === 0x57 &&
      b[9] === 0x45 &&
      b[10] === 0x42 &&
      b[11] === 0x50,
  },
];

/** Non-image attachments allowed in notes and chats. */
const FILE_SIGS: {
  type: string;
  ext: string;
  test: (b: Uint8Array) => boolean;
}[] = [
  {
    type: "application/pdf",
    ext: "pdf",
    test: (b) =>
      b[0] === 0x25 &&
      b[1] === 0x50 &&
      b[2] === 0x44 &&
      b[3] === 0x46,
  },
  {
    type: "application/zip",
    ext: "zip",
    test: (b) =>
      b[0] === 0x50 &&
      b[1] === 0x4b &&
      b[2] === 0x03 &&
      b[3] === 0x04,
  },
  {
    type: "video/mp4",
    ext: "mp4",
    test: (b) =>
      b[4] === 0x66 &&
      b[5] === 0x74 &&
      b[6] === 0x79 &&
      b[7] === 0x70,
  },
  {
    type: "audio/mpeg",
    ext: "mp3",
    test: (b) =>
      (b[0] === 0x49 &&
        b[1] === 0x44 &&
        b[2] === 0x33) ||
      (b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  },
];

const TEXT_EXT = new Set([
  "txt",
  "md",
  "csv",
  "json",
  "log",
  "yml",
  "yaml",
  "py",
  "ts",
  "tsx",
  "js",
  "jsx",
  "java",
  "c",
  "cpp",
  "go",
  "rs",
  "sql",
  "sh",
  "toml",
]);

function looksLikeText(b: Uint8Array): boolean {
  const n = Math.min(b.length, 4096);

  for (let i = 0; i < n; i++) {
    if (b[i] === 0) return false;
  }

  const head = new TextDecoder()
    .decode(b.slice(0, 512))
    .trimStart()
    .toLowerCase();

  return !/^(<!doctype|<html|<svg|<\?xml|<script)/.test(head);
}

export type Detected = {
  type: string;
  ext: string;
  kind: "image" | "file";
};

export function detect(
  bytes: Uint8Array,
  filename: string,
  purpose: Purpose
): Detected {
  const img = IMAGE_SIGS.find((s) => s.test(bytes));

  if (img) {
    return {
      type: img.type,
      ext: img.ext,
      kind: "image",
    };
  }

  if (purpose !== "note" && purpose !== "chat") {
    throw new HttpError(
      415,
      "Only JPEG, PNG, WebP or GIF images are allowed."
    );
  }

  const file = FILE_SIGS.find((s) => s.test(bytes));

  if (file) {
    return {
      type: file.type,
      ext: file.ext,
      kind: "file",
    };
  }

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";

  if (TEXT_EXT.has(ext) && looksLikeText(bytes)) {
    return {
      type: "text/plain; charset=utf-8",
      ext,
      kind: "file",
    };
  }

  throw new HttpError(
    415,
    "This file type isn't allowed. Send images, PDF, ZIP, MP4, MP3 or text/code files."
  );
}

/**
 * Upload a file to Vercel Blob and save its metadata in MongoDB.
 */
export async function storeUpload(
  db: Db,
  owner: string,
  file: File,
  purpose: Purpose
) {
  const auth = blobAuth();

  if (file.size === 0) {
    throw new HttpError(400, "Empty file");
  }

  if (file.size > MAX[purpose]) {
    throw new HttpError(
      413,
      `File too large (max ${MAX[purpose] / 1024 / 1024} MB).`
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  const detected = detect(bytes, file.name, purpose);

  const folder =
    purpose === "avatar"
      ? "avatars"
      : purpose === "cover"
        ? "covers"
        : purpose === "chat"
          ? "chat"
          : "notes";

  const blob = await put(
    `${folder}/${owner}/${randomToken(9)}.${detected.ext}`,
    Buffer.from(bytes),
    {
      access: "public",
      contentType: detected.type,
      addRandomSuffix: true,
      ...auth,
    }
  ).catch((err: Error) => {
    console.error("[blob] upload failed", err);
    throw new HttpError(
      502,
      /private/i.test(err.message)
        ? "File storage: this Blob store is private, but Quant needs a public store (images are shown by URL). Create a public Blob store in Vercel and use its ID."
        : `File storage: upload failed (${err.message.slice(0, 160)}).`,
    );
  });

  const name =
    file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120) ||
    `file.${detected.ext}`;

  const uploadId = randomToken(12);

  await db.collection("uploads").insertOne({
    _id: uploadId as never,
    owner,
    purpose,
    url: blob.url,
    pathname: blob.pathname,
    name,
    size: file.size,
    type: detected.type,
    createdAt: new Date(),
  });

  return {
    id: uploadId,
    url: blob.url,
    name,
    size: file.size,
    type: detected.type,
    kind: detected.kind,
  };
}

/**
 * Delete stored files.
 *
 * Only files recorded in the uploads collection for this owner
 * are removed. Pass owner = null for admin cleanup.
 */
export async function removeBlobs(
  db: Db,
  owner: string | null,
  urls: (string | undefined)[]
) {
  const wanted = urls.filter(
    (url): url is string => Boolean(url)
  );

  if (!wanted.length) return;

  const rows = await db
    .collection("uploads")
    .find(
      owner
        ? { owner, url: { $in: wanted } }
        : { url: { $in: wanted } },
      { projection: { url: 1 } }
    )
    .toArray();

  const ours = rows.map((row) => row.url as string);

  if (!ours.length) return;

  try {
    await del(ours, blobAuth());
  } catch (err) {
    console.error("[blob] delete failed", err);
    return;
  }

  await db.collection("uploads").deleteMany({
    url: { $in: ours },
  });
}
