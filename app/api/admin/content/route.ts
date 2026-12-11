import { handler, HttpError, requireAdmin } from "@/lib/server/auth";
import { removeBlobs } from "@/lib/server/blob";
import { escapeRegex } from "@/lib/server/people";
import { oneOf, readJson, str } from "@/lib/server/sanitize";

const TYPES = ["entries", "workflows", "roadmaps", "uploads", "notes"] as const;

const ownerLookup = [
  { $lookup: { from: "users", localField: "owner", foreignField: "_id", as: "u", pipeline: [{ $project: { username: 1, name: 1, email: 1 } }] } },
  { $set: { ownerUser: { $first: "$u" } } },
  { $unset: "u" },
];

/**
 * Browse everything stored. Notes show only who/what/when — never their content, so people's
 * private conversations stay private even from the admin.
 */
export const GET = handler(async (req: Request) => {
  const { db } = await requireAdmin();
  const sp = new URL(req.url).searchParams;
  const type = oneOf(sp.get("type"), TYPES, "entries");
  const q = (sp.get("q") ?? "").trim().slice(0, 60);
  const re = q ? new RegExp(escapeRegex(q), "i") : null;

  if (type === "notes") {
    const rows = await db
      .collection("notes")
      .aggregate([
        { $sort: { createdAt: -1 } },
        { $limit: 200 },
        { $lookup: { from: "users", localField: "from", foreignField: "_id", as: "f", pipeline: [{ $project: { username: 1 } }] } },
        { $lookup: { from: "users", localField: "to", foreignField: "_id", as: "t", pipeline: [{ $project: { username: 1 } }] } },
        { $project: { id: "$_id", _id: 0, kind: 1, read: 1, createdAt: 1, from: { $first: "$f.username" }, to: { $first: "$t.username" }, size: "$file.size" } },
      ])
      .toArray();
    return Response.json({ type, rows });
  }

  const match = re ? (type === "uploads" ? { name: re } : { title: re }) : {};
  const rows = await db
    .collection(type)
    .aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $limit: 200 },
      ...ownerLookup,
      { $project: type === "uploads" ? { pathname: 0 } : { _id: 0, content: 0, nodes: 0, edges: 0, items: 0 } },
    ])
    .toArray();
  return Response.json({ type, rows });
});

/** Remove one item (moderation). */
export const DELETE = handler(async (req: Request) => {
  const { db } = await requireAdmin(req);
  const body = await readJson(req, 1000);
  const type = oneOf(body.type, TYPES, "entries");
  const id = str(body.id, 80);
  const owner = str(body.owner, 64);
  if (!id) throw new HttpError(400, "Missing id");
  if (type === "uploads") {
    const up = await db.collection("uploads").findOne({ _id: id as never });
    if (up) await removeBlobs(db, null, [up.url]);
  } else if (type === "notes") {
    const n = await db.collection("notes").findOne({ _id: id as never });
    if (n?.file) await removeBlobs(db, null, [n.file.blobUrl]);
    await db.collection("notes").deleteOne({ _id: id as never });
  } else {
    const doc = await db.collection(type).findOneAndDelete({ owner, id });
    if (doc?.cover) await removeBlobs(db, null, [doc.cover]);
  }
  return Response.json({ ok: true });
});
