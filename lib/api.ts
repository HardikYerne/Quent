"use client";

/** Small fetch helper for our JSON API. Throws an Error with the server's message. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; keepalive?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
    headers: opts.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    credentials: "same-origin",
    cache: "no-store",
    keepalive: opts.keepalive,
    signal: opts.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export type Uploaded = { id: string; url?: string; name: string; size: number; type: string; kind: "image" | "file" };

/** Upload to Vercel Blob through /api/upload. */
export async function uploadFile(file: Blob, purpose: "cover" | "avatar" | "note" | "chat", name = "upload"): Promise<Uploaded> {
  const form = new FormData();
  form.append("file", file instanceof File ? file : new File([file], name, { type: file.type }));
  form.append("purpose", purpose);
  const res = await fetch("/api/upload", { method: "POST", body: form, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Upload failed");
  return data as Uploaded;
}

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`);
