import { ADMIN_EMAIL, handler, HttpError, requireAdmin } from "@/lib/server/auth";
import { deleteUserData } from "@/lib/server/account";
import { escapeRegex } from "@/lib/server/people";
import { bool, readJson, str } from "@/lib/server/sanitize";
import type { UserDoc } from "@/lib/server/types";

export const GET = handler(async (req: Request) => {
  const { db } = await requireAdmin();
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 60);
  const page = Math.max(0, Number(sp.get("page")) || 0);
  const filter = q ? { $or: ["email", "username", "name"].map((f) => ({ [f]: new RegExp(escapeRegex(q), "i") })) } : {};
  const [rows, total] = await Promise.all([
    db
      .collection<UserDoc>("users")
      .aggregate([
        { $match: filter },
        { $sort: { createdAt: -1 } },
        { $skip: page * 50 },
        { $limit: 50 },
        { $lookup: { from: "entries", localField: "_id", foreignField: "owner", as: "e", pipeline: [{ $project: { _id: 1 } }] } },
        { $lookup: { from: "contributions", localField: "_id", foreignField: "owner", as: "c", pipeline: [{ $project: { _id: 1 } }] } },
        {
          $project: {
            id: "$_id",
            _id: 0,
            email: 1,
            username: 1,
            name: 1,
            image: 1,
            role: 1,
            banned: 1,
            providers: 1,
            privacy: 1,
            createdAt: 1,
            lastLoginAt: 1,
            entries: { $size: "$e" },
            contributions: { $size: "$c" },
          },
        },
      ])
      .toArray(),
    db.collection("users").countDocuments(filter),
  ]);
  return Response.json({ users: rows, total, page });
});

/** Suspend / restore a user. Suspending signs them out everywhere. */
export const PATCH = handler(async (req: Request) => {
  const { user: admin, db } = await requireAdmin(req);
  const body = await readJson(req, 1000);
  const target = await db.collection<UserDoc>("users").findOne({ _id: str(body.userId, 64) });
  if (!target) throw new HttpError(404, "User not found");
  if (target._id === admin._id || target.email === ADMIN_EMAIL) throw new HttpError(400, "You can't suspend the admin account.");
  const banned = bool(body.banned);
  await db.collection("users").updateOne({ _id: target._id as never }, { $set: { banned } });
  if (banned) await db.collection("sessions").deleteMany({ userId: target._id });
  return Response.json({ ok: true, banned });
});

/** Permanently delete a user and all their data. */
export const DELETE = handler(async (req: Request) => {
  const { user: admin, db } = await requireAdmin(req);
  const body = await readJson(req, 1000);
  const target = await db.collection<UserDoc>("users").findOne({ _id: str(body.userId, 64) });
  if (!target) throw new HttpError(404, "User not found");
  if (target._id === admin._id || target.email === ADMIN_EMAIL) throw new HttpError(400, "You can't delete the admin account here.");
  await deleteUserData(target._id);
  return Response.json({ ok: true });
});
