import "server-only";
import type { Db } from "mongodb";
import * as Y from "yjs";
import { HttpError } from "./auth";
import { cmembers } from "./communities";
import { convs, memberCards } from "./chat";
import { id as cleanId } from "./sanitize";
import type { RoomDoc, RoomPresenceDoc, RoomUpdateDoc } from "./types";

/**
 * Code rooms: shared projects edited live in the browser. Each room is one Yjs document
 * (a map of file name → shared text). Edits are small binary "updates" that every browser merges
 * in any order with the same result, so the server only has to store and hand them out in sequence.
 *
 * Storage: `snapshot` is the merged state up to `snapshotSeq`; newer updates sit in room_updates
 * and are folded into the snapshot once enough pile up.
 */

export const rooms = (db: Db) => db.collection<RoomDoc>("rooms");
export const roomUpdates = (db: Db) => db.collection<RoomUpdateDoc>("room_updates");
export const roomPresence = (db: Db) => db.collection<RoomPresenceDoc>("room_presence");

/** Fold updates into the snapshot once this many are waiting. */
const COMPACT_AFTER = 150;
/** Cursor/selection info older than this is dropped (closed tab). */
export const PRESENCE_MS = 30_000;
export const MAX_ROOM_BYTES = 2_000_000;

export const TEMPLATES = {
  web: {
    label: "HTML, CSS & JavaScript",
    files: {
      "index.html": `<!doctype html>\n<html>\n  <head>\n    <link rel="stylesheet" href="style.css" />\n  </head>\n  <body>\n    <h1>Hello, Quant!</h1>\n    <button id="btn">Click me</button>\n    <script src="script.js"></script>\n  </body>\n</html>\n`,
      "style.css": `body {\n  font-family: system-ui, sans-serif;\n  padding: 2rem;\n}\n\nbutton {\n  padding: 0.5rem 1rem;\n}\n`,
      "script.js": `let clicks = 0;\ndocument.getElementById("btn").addEventListener("click", () => {\n  clicks++;\n  console.log("clicked", clicks, "times");\n});\n`,
    },
  },
  javascript: {
    label: "JavaScript",
    files: { "main.js": `// Press Run to execute. console.log output shows below.\nfunction fib(n) {\n  return n < 2 ? n : fib(n - 1) + fib(n - 2);\n}\n\nfor (let i = 0; i < 10; i++) console.log(i, fib(i));\n` },
  },
  python: {
    label: "Python",
    files: { "main.py": `# Press Run: Python runs right in your browser. input() reads from the Input box.\ndef fib(n):\n    return n if n < 2 else fib(n - 1) + fib(n - 2)\n\nfor i in range(10):\n    print(i, fib(i))\n` },
  },
  java: {
    label: "Java",
    files: { "Main.java": `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Quant!");\n    }\n}\n` },
  },
  cpp: {
    label: "C / C++",
    files: { "main.cpp": `#include <iostream>\n\nint main() {\n    std::cout << "Hello, Quant!" << std::endl;\n    return 0;\n}\n` },
  },
  sql: {
    label: "SQL",
    files: { "schema.sql": `CREATE TABLE users (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL\n);\n\nSELECT * FROM users;\n` },
  },
  blank: { label: "Blank", files: { "notes.md": "# Notes\n" } },
} as const;
export type TemplateKey = keyof typeof TEMPLATES;
export const TEMPLATE_KEYS = Object.keys(TEMPLATES) as TemplateKey[];

export function starterSnapshot(template: TemplateKey) {
  const doc = new Y.Doc();
  const files = doc.getMap<Y.Text>("files");
  for (const [name, text] of Object.entries(TEMPLATES[template].files)) files.set(name, new Y.Text(text));
  return Buffer.from(Y.encodeStateAsUpdate(doc)).toString("base64");
}

/** Who may open a room: its owner, members of the chat/channel it was shared in, or of its community. */
export async function canAccess(db: Db, r: RoomDoc, userId: string) {
  if (r.owner === userId) return true;
  if (r.conv && (await convs(db).findOne({ _id: r.conv, memberIds: userId }, { projection: { _id: 1 } }))) return true;
  if (r.community && (await cmembers(db).findOne({ community: r.community, user: userId }, { projection: { _id: 1 } }))) return true;
  return false;
}

export async function loadRoom(db: Db, userId: string, rawId: unknown) {
  const id = cleanId(rawId);
  const r = id ? await rooms(db).findOne({ _id: id }) : null;
  if (!r || !(await canAccess(db, r, userId))) throw new HttpError(404, "Code room not found");
  return r;
}

/** Store edits; returns the sequence number of the last one. */
export async function appendUpdates(db: Db, r: RoomDoc, from: string, updates: string[]) {
  if (!updates.length) return null;
  const res = await rooms(db).findOneAndUpdate(
    { _id: r._id },
    { $inc: { seq: updates.length }, $set: { updatedAt: new Date() } },
    { returnDocument: "after", projection: { seq: 1, snapshotSeq: 1 } },
  );
  if (!res) throw new HttpError(404, "Code room not found");
  const first = res.seq - updates.length + 1;
  const now = new Date();
  await roomUpdates(db).insertMany(updates.map((data, i) => ({ _id: `${r._id}:${first + i}`, room: r._id, seq: first + i, from, data, createdAt: now })));
  if (res.seq - res.snapshotSeq >= COMPACT_AFTER) await compact(db, r._id).catch(() => {});
  return res.seq;
}

/** Merge waiting updates into the snapshot. Safe to race: only one writer wins the snapshotSeq check. */
export async function compact(db: Db, roomId: string) {
  const r = await rooms(db).findOne({ _id: roomId });
  if (!r) return;
  const pending = await roomUpdates(db).find({ room: roomId, seq: { $gt: r.snapshotSeq } }).sort({ seq: 1 }).toArray();
  // only fold a contiguous run, so an update still being written isn't skipped
  let upto = r.snapshotSeq;
  const parts: Uint8Array[] = [Buffer.from(r.snapshot, "base64")];
  for (const u of pending) {
    if (u.seq !== upto + 1) break;
    parts.push(Buffer.from(u.data, "base64"));
    upto = u.seq;
  }
  if (upto === r.snapshotSeq) return;
  const merged = Buffer.from(Y.mergeUpdates(parts)).toString("base64");
  const ok = await rooms(db).updateOne({ _id: roomId, snapshotSeq: r.snapshotSeq }, { $set: { snapshot: merged, snapshotSeq: upto } });
  if (ok.modifiedCount) await roomUpdates(db).deleteMany({ room: roomId, seq: { $lte: upto } });
}

/**
 * Updates after `since`. Sequence numbers are handed out before the update is written, so a later
 * number can land first; stop at a gap unless it's old enough that its writer must have failed.
 */
export async function updatesSince(db: Db, roomId: string, since: number, viewer: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = await rooms(db).findOne({ _id: roomId }, { projection: { snapshotSeq: 1 } });
    if (!head) throw new HttpError(404, "Code room not found");
    const behind = since < head.snapshotSeq;
    const from = behind ? head.snapshotSeq : since;
    const [rows, full] = await Promise.all([
      roomUpdates(db).find({ room: roomId, seq: { $gt: from } }).sort({ seq: 1 }).limit(500).toArray(),
      behind ? rooms(db).findOne({ _id: roomId }, { projection: { snapshot: 1, snapshotSeq: 1 } }) : null,
    ]);
    // a compaction may have moved the snapshot while we read: start over so nothing is skipped
    const after = await rooms(db).findOne({ _id: roomId }, { projection: { snapshotSeq: 1 } });
    if (!after || after.snapshotSeq !== head.snapshotSeq || (full && full.snapshotSeq !== head.snapshotSeq)) continue;
    const { list, cursor } = contiguous(rows, from);
    return {
      snapshot: full ? full.snapshot : null,
      updates: (full ? list : list.filter((u) => u.from !== viewer)).map((u) => u.data),
      cursor,
    };
  }
  return { snapshot: null, updates: [] as string[], cursor: since };
}

function contiguous(rows: RoomUpdateDoc[], from: number) {
  let cursor = from;
  const list: RoomUpdateDoc[] = [];
  for (const u of rows) {
    if (u.seq !== cursor + 1 && Date.now() - +u.createdAt < 5000) break;
    list.push(u);
    cursor = u.seq;
  }
  return { list, cursor };
}

export async function roomView(db: Db, r: RoomDoc, viewer: string) {
  const cards = await memberCards(db, [r.owner]);
  const conv = r.conv ? await convs(db).findOne({ _id: r.conv }, { projection: { type: 1, name: 1 } }) : null;
  const community = r.community ? await db.collection("communities").findOne({ _id: r.community as never }, { projection: { slug: 1, name: 1 } }) : null;
  return {
    id: r._id,
    title: r.title,
    tech: r.tech ?? "blank",
    owner: cards.get(r.owner) ?? null,
    isOwner: r.owner === viewer,
    conv: conv ? { id: conv._id, type: conv.type, name: conv.name ?? "" } : null,
    community: community ? { id: String(community._id), slug: community.slug as string, name: community.name as string } : null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export const listView = (r: RoomDoc) => ({ id: r._id, title: r.title, tech: r.tech ?? "blank", owner: r.owner, updatedAt: r.updatedAt });

/** The room's files as plain text right now (used by the assistant and exports). */
export async function roomFiles(db: Db, roomId: string): Promise<Record<string, string>> {
  const r = await rooms(db).findOne({ _id: roomId });
  if (!r) return {};
  const doc = new Y.Doc();
  Y.applyUpdate(doc, Buffer.from(r.snapshot, "base64"));
  const rest = await roomUpdates(db).find({ room: roomId, seq: { $gt: r.snapshotSeq } }).sort({ seq: 1 }).toArray();
  for (const u of rest) Y.applyUpdate(doc, Buffer.from(u.data, "base64"));
  const out: Record<string, string> = {};
  doc.getMap<Y.Text>("files").forEach((t, name) => (out[name] = t.toString()));
  doc.destroy();
  return out;
}
