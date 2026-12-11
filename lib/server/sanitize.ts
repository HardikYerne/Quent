import "server-only";
import { HttpError } from "./auth";

/**
 * Whitelist validators for everything users store. Unknown fields are dropped, strings are
 * length-capped, and links must be http(s) so nothing like `javascript:` can reach other users.
 */

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
export const num = (v: unknown, min = -1e6, max = 1e6): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 0;
export const bool = (v: unknown): boolean => v === true;
export const id = (v: unknown): string => (typeof v === "string" && ID_RE.test(v) ? v : "");
export const optId = (v: unknown): string | undefined => id(v) || undefined;
export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}
export function arr<T>(v: unknown, max: number, fn: (x: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const x of v.slice(0, max)) {
    const y = fn(x);
    if (y !== null) out.push(y);
  }
  return out;
}
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** http(s) URL or "" */
export function url(v: unknown, max = 2000): string {
  const s = str(v, max).trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

/** Images may only come from our Blob store or another https host; never data: or javascript:. */
export function imageUrl(v: unknown): string {
  const u = url(v);
  return u.startsWith("https://") ? u : "";
}

const isoDate = (v: unknown): string => {
  const s = str(v, 40);
  return s && !Number.isNaN(Date.parse(s)) ? s : new Date().toISOString();
};
const dayKey = (v: unknown): string => {
  const s = str(v, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
};

/* ---------- Per-collection schemas ---------- */

function entry(v: unknown) {
  const o = obj(v);
  return {
    id: id(o.id),
    kind: oneOf(o.kind, ["project", "mini-project", "topic", "note"] as const, "project"),
    title: str(o.title, 200) || "Untitled",
    tech: str(o.tech, 60),
    status: oneOf(o.status, ["planned", "in-progress", "done"] as const, "planned"),
    description: str(o.description, 2000),
    content: str(o.content, 50_000),
    tags: arr(o.tags, 30, (t) => str(t, 40) || null),
    repoUrl: url(o.repoUrl),
    videoUrl: url(o.videoUrl),
    deployUrl: url(o.deployUrl),
    demoUrl: url(o.demoUrl),
    cover: imageUrl(o.cover),
    createdAt: isoDate(o.createdAt),
    updatedAt: isoDate(o.updatedAt),
  };
}

function workflow(v: unknown) {
  const o = obj(v);
  return {
    id: id(o.id),
    title: str(o.title, 200) || "Untitled workflow",
    description: str(o.description, 2000),
    entryId: optId(o.entryId),
    nodes: arr(o.nodes, 300, (n) => {
      const x = obj(n);
      const nid = id(x.id);
      return nid
        ? {
            id: nid,
            type: oneOf(x.type, ["trigger", "step", "check", "deploy", "note"] as const, "step"),
            label: str(x.label, 120),
            detail: str(x.detail, 1000),
            x: num(x.x),
            y: num(x.y),
          }
        : null;
    }),
    edges: arr(o.edges, 600, (e) => {
      const x = obj(e);
      const eid = id(x.id);
      return eid && id(x.from) && id(x.to) ? { id: eid, from: id(x.from), to: id(x.to) } : null;
    }),
    createdAt: isoDate(o.createdAt),
    updatedAt: isoDate(o.updatedAt),
  };
}

function roadmap(v: unknown) {
  const o = obj(v);
  return {
    id: id(o.id),
    title: str(o.title, 200) || "Untitled roadmap",
    description: str(o.description, 2000),
    entryId: optId(o.entryId),
    phases: arr(o.phases, 50, (p) => {
      const x = obj(p);
      return id(x.id) ? { id: id(x.id), title: str(x.title, 200) } : null;
    }),
    items: arr(o.items, 1000, (i) => {
      const x = obj(i);
      return id(x.id) && id(x.phaseId) ? { id: id(x.id), phaseId: id(x.phaseId), title: str(x.title, 300), done: bool(x.done) } : null;
    }),
    createdAt: isoDate(o.createdAt),
    updatedAt: isoDate(o.updatedAt),
  };
}

function contribution(v: unknown) {
  const o = obj(v);
  const href = str(o.href, 200);
  return {
    id: id(o.id),
    date: dayKey(o.date),
    type: oneOf(o.type, ["created", "updated", "completed", "manual"] as const, "manual"),
    message: str(o.message, 500),
    entryId: optId(o.entryId),
    // internal links only
    href: href.startsWith("/") && !href.startsWith("//") ? href : undefined,
    createdAt: isoDate(o.createdAt),
  };
}

export const COLLECTIONS = {
  entries: entry,
  workflows: workflow,
  roadmaps: roadmap,
  contributions: contribution,
} as const;
export type CollectionName = keyof typeof COLLECTIONS;
export const isCollection = (c: unknown): c is CollectionName => typeof c === "string" && c in COLLECTIONS;

/** Read a JSON body with a size cap. */
export async function readJson(req: Request, maxBytes = 1_000_000): Promise<Record<string, unknown>> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new HttpError(413, "Request too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request too large");
  try {
    return obj(JSON.parse(text));
  } catch {
    return {};
  }
}
