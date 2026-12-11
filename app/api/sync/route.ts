import type { AnyBulkWriteOperation } from "mongodb";
import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { removeBlobs } from "@/lib/server/blob";
import { COLLECTIONS, id, isCollection, readJson, type CollectionName } from "@/lib/server/sanitize";

/**
 * Batched writes from the client store: [{ c, op: "put" | "del", id, doc }].
 * Every document is validated and always scoped to the signed-in owner.
 */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`sync:${user._id}`, 600, 60);
  const body = await readJson(req, 4_000_000);
  const ops = Array.isArray(body.ops) ? body.ops.slice(0, 2000) : [];
  if (!ops.length) return Response.json({ ok: true, applied: 0 });

  const batches = new Map<CollectionName, AnyBulkWriteOperation[]>();
  const entryIds: string[] = [];
  for (const raw of ops) {
    const op = raw as { c?: unknown; op?: unknown; id?: unknown; doc?: unknown };
    if (!isCollection(op.c)) throw new HttpError(400, "Unknown collection");
    const docId = id(op.id);
    if (!docId) throw new HttpError(400, "Bad id");
    const list = batches.get(op.c) ?? [];
    if (op.c === "entries") entryIds.push(docId);
    if (op.op === "del") {
      list.push({ deleteOne: { filter: { owner: user._id, id: docId } } });
    } else if (op.op === "put") {
      const clean = COLLECTIONS[op.c](op.doc) as Record<string, unknown>;
      clean.id = docId;
      list.push({ replaceOne: { filter: { owner: user._id, id: docId }, replacement: { ...clean, owner: user._id }, upsert: true } });
    } else throw new HttpError(400, "Bad op");
    batches.set(op.c, list);
  }
  // Remember entry covers before writing, so replaced/deleted cover images can be cleaned up.
  const before = entryIds.length
    ? await db.collection("entries").find({ owner: user._id, id: { $in: entryIds } }, { projection: { cover: 1 } }).toArray()
    : [];

  await Promise.all([...batches].map(([c, list]) => db.collection(c).bulkWrite(list, { ordered: true })));

  if (before.length) {
    const after = await db.collection("entries").find({ owner: user._id, id: { $in: entryIds } }, { projection: { cover: 1 } }).toArray();
    const still = new Set(after.map((d) => d.cover));
    await removeBlobs(db, user._id, before.map((d) => d.cover).filter((c) => c && !still.has(c)));
  }
  return Response.json({ ok: true, applied: ops.length });
});
