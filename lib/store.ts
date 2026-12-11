"use client";

import { useSyncExternalStore } from "react";
import { dateKey } from "./dates";
import { youtubeId } from "./media";

/**
 * App data for the signed-in user, synced to MongoDB. Components read it with `useData()` and
 * change it with the functions below; syncing happens in the background.
 */

export const KINDS = {
  project: "Project",
  "mini-project": "Mini project",
  topic: "Topic",
  note: "Note",
} as const;
export type EntryKind = keyof typeof KINDS;

export const STATUSES = {
  planned: "Planned",
  "in-progress": "In progress",
  done: "Done",
} as const;
export type EntryStatus = keyof typeof STATUSES;

export type Entry = {
  id: string;
  kind: EntryKind;
  title: string;
  tech: string;
  status: EntryStatus;
  description: string;
  content: string;
  tags: string[];
  repoUrl: string; // GitHub repository
  videoUrl: string; // YouTube video
  deployUrl: string; // live deployment
  demoUrl: string; // any other link (Figma, docs…)
  cover: string; // cover image: data URL or https URL; empty = automatic
  createdAt: string;
  updatedAt: string;
};
export type EntryInput = Omit<Entry, "id" | "createdAt" | "updatedAt">;

/* ---------- Workflows (node graphs) ---------- */

export const NODE_TYPES = {
  trigger: "Trigger",
  step: "Step",
  check: "Check",
  deploy: "Deploy",
  note: "Note",
} as const;
export type NodeType = keyof typeof NODE_TYPES;

export type WfNode = { id: string; type: NodeType; label: string; detail: string; x: number; y: number };
export type WfEdge = { id: string; from: string; to: string };
export type Workflow = {
  id: string;
  title: string;
  description: string;
  entryId?: string;
  nodes: WfNode[];
  edges: WfEdge[];
  createdAt: string;
  updatedAt: string;
};

/* ---------- Roadmaps (phase boards) ---------- */

export type RoadmapPhase = { id: string; title: string };
export type RoadmapItem = { id: string; phaseId: string; title: string; done: boolean };
export type Roadmap = {
  id: string;
  title: string;
  description: string;
  entryId?: string;
  phases: RoadmapPhase[];
  items: RoadmapItem[];
  createdAt: string;
  updatedAt: string;
};

/* ---------- Contributions ---------- */

export type ContributionType = "created" | "updated" | "completed" | "manual";
export type Contribution = {
  id: string;
  date: string; // local YYYY-MM-DD
  type: ContributionType;
  message: string;
  entryId?: string;
  href?: string;
  createdAt: string;
};

export type Data = {
  entries: Entry[];
  contributions: Contribution[];
  workflows: Workflow[];
  roadmaps: Roadmap[];
};
type Coll = keyof Data;
const COLLS: Coll[] = ["entries", "workflows", "roadmaps", "contributions"];

/** Data saved in this browser before accounts existed (offered as a one-time import). */
export const LEGACY_KEY = "elh:data:v1";
const EMPTY: Data = { entries: [], contributions: [], workflows: [], roadmaps: [] };

/* ------------------------------------------------------------------------------------------
 * Storage: MongoDB through /api/data (load) and /api/sync (batched writes).
 *  - Every mutation below produces a new Data object; `write` diffs it against the previous one
 *    and queues `put` / `del` ops per document, so the mutation functions never talk to the API.
 *  - The queue is debounced, retried with backoff, and kept in localStorage until the server
 *    confirms it, so nothing is lost on a flaky connection or a reload.
 *  - A per-user copy in localStorage makes the next page load instant.
 * ---------------------------------------------------------------------------------------- */

type Op = { c: Coll; op: "put" | "del"; id: string; doc?: unknown };
export type SyncState = "idle" | "loading" | "saving" | "saved" | "offline" | "error";

let cache: Data = EMPTY;
let owner: string | null = null;
let sync: SyncState = "idle";
let loaded = false;
const queue = new Map<string, Op>();
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight = false;
let retryMs = 2000;
const listeners = new Set<() => void>();

const cacheKey = () => `quant:cache:${owner}`;
const queueKey = () => `quant:pending:${owner}`;
const emit = () => listeners.forEach((l) => l());

function read(): Data {
  return cache;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setSync(next: SyncState) {
  if (sync !== next) {
    sync = next;
    emit();
  }
}

function saveLocal() {
  if (!owner) return;
  try {
    localStorage.setItem(cacheKey(), JSON.stringify(cache));
    localStorage.setItem(queueKey(), JSON.stringify([...queue.values()]));
  } catch {
    /* quota — the server copy is the source of truth */
  }
}

function diff(prev: Data, next: Data): Op[] {
  const ops: Op[] = [];
  for (const c of COLLS) {
    if (prev[c] === next[c]) continue;
    const before = new Map<string, unknown>((prev[c] as { id: string }[]).map((d) => [d.id, d]));
    for (const d of next[c] as { id: string }[]) {
      if (before.get(d.id) !== d) ops.push({ c, op: "put", id: d.id, doc: d });
      before.delete(d.id);
    }
    for (const id of before.keys()) ops.push({ c, op: "del", id });
  }
  return ops;
}

function write(next: Data) {
  const ops = diff(cache, next);
  cache = next;
  for (const op of ops) queue.set(`${op.c}:${op.id}`, op);
  saveLocal();
  emit();
  if (ops.length) schedule(600);
}

function schedule(ms: number) {
  clearTimeout(timer);
  timer = setTimeout(flush, ms);
}

async function flush(keepalive = false): Promise<void> {
  if (!owner || inFlight || !queue.size) return;
  inFlight = true;
  const batch = [...queue.entries()].slice(0, 500);
  setSync("saving");
  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ops: batch.map(([, op]) => op) }),
      credentials: "same-origin",
      keepalive,
    });
    if (res.status === 401) {
      window.location.href = "/login";
      return;
    }
    if (!res.ok) throw new Error(String(res.status));
    // drop only ops that weren't replaced by a newer edit while the request was in flight
    for (const [key, op] of batch) if (queue.get(key) === op) queue.delete(key);
    saveLocal();
    retryMs = 2000;
    setSync(queue.size ? "saving" : "saved");
  } catch {
    setSync(navigator.onLine ? "error" : "offline");
    retryMs = Math.min(retryMs * 2, 60_000);
    schedule(retryMs);
  } finally {
    inFlight = false;
    if (queue.size && sync === "saving") schedule(300);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => schedule(100));
  // try to send anything unsaved when the tab closes
  window.addEventListener("pagehide", () => void flush(true));
}

/** Load the signed-in user's data (called once the session is known). */
export async function loadUserData(userId: string) {
  if (owner === userId && loaded) return;
  owner = userId;
  loaded = false;
  queue.clear();
  try {
    const local = localStorage.getItem(cacheKey());
    if (local) cache = normalize(JSON.parse(local));
    const pending: Op[] = JSON.parse(localStorage.getItem(queueKey()) ?? "[]");
    for (const op of pending) queue.set(`${op.c}:${op.id}`, op);
  } catch {
    cache = EMPTY;
  }
  setSync("loading");
  emit();
  try {
    await flush(); // unsaved edits from last time go first
    const res = await fetch("/api/data", { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) {
      window.location.href = "/login";
      return;
    }
    if (!res.ok) throw new Error(String(res.status));
    const server = normalize(await res.json());
    // anything still queued (not yet confirmed) wins over the server copy
    cache = queue.size ? applyQueue(server) : server;
    loaded = true;
    saveLocal();
    setSync("saved");
    emit();
  } catch {
    setSync("error");
    schedule(retryMs);
  }
}

function applyQueue(base: Data): Data {
  const next = { ...base };
  for (const op of queue.values()) {
    const list = (next[op.c] as { id: string }[]).filter((d) => d.id !== op.id);
    next[op.c] = (op.op === "put" ? [op.doc, ...list] : list) as never;
  }
  return next;
}

export function resetData() {
  owner = null;
  loaded = false;
  cache = EMPTY;
  queue.clear();
  setSync("idle");
  emit();
}

export const useSyncState = () => useSyncExternalStore(subscribe, () => sync, () => "idle" as SyncState);
export const useDataLoaded = () => useSyncExternalStore(subscribe, () => loaded, () => false);

export function normalize(value: unknown): Data {
  const v = value as Partial<Data> | null;
  if (!v || !Array.isArray(v.entries) || !Array.isArray(v.contributions)) {
    throw new Error("Invalid data file: expected { entries: [], contributions: [] }");
  }
  return {
    entries: v.entries.map(upgradeEntry),
    contributions: v.contributions,
    workflows: Array.isArray(v.workflows) ? v.workflows : [],
    roadmaps: Array.isArray(v.roadmaps) ? v.roadmaps : [],
  };
}

/** Fill fields added in later versions; move a YouTube link saved as "demo" into the video slot. */
function upgradeEntry(e: Entry): Entry {
  const demoIsVideo = !e.videoUrl && youtubeId(e.demoUrl);
  return {
    ...e,
    videoUrl: e.videoUrl ?? (demoIsVideo ? e.demoUrl : ""),
    deployUrl: e.deployUrl ?? "",
    demoUrl: demoIsVideo ? "" : (e.demoUrl ?? ""),
    cover: e.cover ?? "",
    tags: e.tags ?? [],
  };
}

export function useData(): Data {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export const uid = () => crypto.randomUUID().slice(0, 12);
const now = () => new Date().toISOString();

function contribution(
  type: ContributionType,
  message: string,
  extra: { entryId?: string; href?: string; date?: string } = {},
): Contribution {
  return { id: uid(), date: extra.date ?? dateKey(), type, message, entryId: extra.entryId, href: extra.href, createdAt: now() };
}

/** Log an "updated" contribution at most once per item per day, so editing sessions count without spam. */
function touchOnce(data: Data, href: string, message: string): Contribution[] {
  const today = dateKey();
  const already = data.contributions.some((c) => c.href === href && c.date === today);
  return already ? data.contributions : [contribution("updated", message, { href }), ...data.contributions];
}

/* ---------- Entries ---------- */

export function addEntry(input: EntryInput): Entry {
  const data = read();
  const entry: Entry = { ...input, id: uid(), createdAt: now(), updatedAt: now() };
  write({
    ...data,
    entries: [entry, ...data.entries],
    contributions: [
      contribution("created", `Added ${KINDS[entry.kind].toLowerCase()} “${entry.title}”`, { entryId: entry.id }),
      ...data.contributions,
    ],
  });
  return entry;
}

export function updateEntry(id: string, patch: Partial<EntryInput>) {
  const data = read();
  const before = data.entries.find((e) => e.id === id);
  if (!before) return;
  const after: Entry = { ...before, ...patch, updatedAt: now() };
  const completed = before.status !== "done" && after.status === "done";
  write({
    ...data,
    entries: data.entries.map((e) => (e.id === id ? after : e)),
    contributions: [
      contribution(completed ? "completed" : "updated", `${completed ? "Completed" : "Updated"} “${after.title}”`, {
        entryId: id,
      }),
      ...data.contributions,
    ],
  });
}

export function deleteEntry(id: string) {
  const data = read();
  write({
    ...data,
    entries: data.entries.filter((e) => e.id !== id),
    workflows: data.workflows.map((w) => (w.entryId === id ? { ...w, entryId: undefined } : w)),
    roadmaps: data.roadmaps.map((r) => (r.entryId === id ? { ...r, entryId: undefined } : r)),
  });
}

/* ---------- Workflows ---------- */

export function createWorkflow(input: Pick<Workflow, "title" | "description" | "entryId" | "nodes" | "edges">): Workflow {
  const data = read();
  const wf: Workflow = { ...input, id: uid(), createdAt: now(), updatedAt: now() };
  write({
    ...data,
    workflows: [wf, ...data.workflows],
    contributions: [
      contribution("created", `Created workflow “${wf.title}”`, { href: `/workflows/${wf.id}` }),
      ...data.contributions,
    ],
  });
  return wf;
}

export function saveWorkflow(id: string, patch: Partial<Omit<Workflow, "id" | "createdAt">>) {
  const data = read();
  const wf = data.workflows.find((w) => w.id === id);
  if (!wf) return;
  const next = { ...wf, ...patch, updatedAt: now() };
  write({
    ...data,
    workflows: data.workflows.map((w) => (w.id === id ? next : w)),
    contributions: touchOnce(data, `/workflows/${id}`, `Worked on workflow “${next.title}”`),
  });
}

export function deleteWorkflow(id: string) {
  const data = read();
  write({ ...data, workflows: data.workflows.filter((w) => w.id !== id) });
}

/* ---------- Roadmaps ---------- */

export function createRoadmap(input: Pick<Roadmap, "title" | "description" | "entryId" | "phases" | "items">): Roadmap {
  const data = read();
  const rm: Roadmap = { ...input, id: uid(), createdAt: now(), updatedAt: now() };
  write({
    ...data,
    roadmaps: [rm, ...data.roadmaps],
    contributions: [
      contribution("created", `Created roadmap “${rm.title}”`, { href: `/roadmaps/${rm.id}` }),
      ...data.contributions,
    ],
  });
  return rm;
}

export function saveRoadmap(id: string, patch: Partial<Omit<Roadmap, "id" | "createdAt">>) {
  const data = read();
  const rm = data.roadmaps.find((r) => r.id === id);
  if (!rm) return;
  const next = { ...rm, ...patch, updatedAt: now() };
  const href = `/roadmaps/${id}`;

  // Each newly checked-off item is its own contribution.
  const newlyDone = next.items.filter((i) => i.done && !rm.items.find((o) => o.id === i.id)?.done);
  const contributions = newlyDone.length
    ? [
        ...newlyDone.map((i) => contribution("completed", `Completed “${i.title}” in ${next.title}`, { href })),
        ...data.contributions,
      ]
    : touchOnce(data, href, `Worked on roadmap “${next.title}”`);

  write({ ...data, roadmaps: data.roadmaps.map((r) => (r.id === id ? next : r)), contributions });
}

export function deleteRoadmap(id: string) {
  const data = read();
  write({ ...data, roadmaps: data.roadmaps.filter((r) => r.id !== id) });
}

/* ---------- Contributions ---------- */

export function logContribution(message: string, opts: { date?: string; entryId?: string } = {}) {
  const data = read();
  write({ ...data, contributions: [contribution("manual", message.trim(), opts), ...data.contributions] });
}

export function deleteContribution(id: string) {
  const data = read();
  write({ ...data, contributions: data.contributions.filter((c) => c.id !== id) });
}

export function contributionHref(c: Contribution): string | undefined {
  return c.href ?? (c.entryId ? `/projects/${c.entryId}` : undefined);
}

export function exportData(): string {
  return JSON.stringify({ app: "quant", version: 2, exportedAt: now(), ...read() }, null, 2);
}

/** Restore a backup file: replaces everything in your account with its contents. */
export function importData(json: string) {
  write(normalize(JSON.parse(json)));
}

/** Add another data set to your account, keeping what's there (ids already present are skipped). */
export function mergeData(extra: Data) {
  const data = read();
  const merge = <T extends { id: string }>(a: T[], b: T[]) => {
    const have = new Set(a.map((x) => x.id));
    return [...b.filter((x) => !have.has(x.id)), ...a];
  };
  write({
    entries: merge(data.entries, extra.entries),
    workflows: merge(data.workflows, extra.workflows),
    roadmaps: merge(data.roadmaps, extra.roadmaps),
    contributions: merge(data.contributions, extra.contributions),
  });
}
