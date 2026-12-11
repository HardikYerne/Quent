import { handler, requireAdmin } from "@/lib/server/auth";

export const GET = handler(async () => {
  const { db } = await requireAdmin();
  const since = (d: number) => new Date(Date.now() - d * 864e5);
  const c = (name: string, filter = {}) => db.collection(name).countDocuments(filter);
  const [users, active7, banned, entries, workflows, roadmaps, contributions, notes, follows, pending, blocks, uploadAgg, signups, topUsers, kinds] =
    await Promise.all([
      c("users"),
      c("users", { lastLoginAt: { $gte: since(7) } }),
      c("users", { banned: true }),
      c("entries"),
      c("workflows"),
      c("roadmaps"),
      c("contributions"),
      c("notes"),
      c("follows", { status: "accepted" }),
      c("follows", { status: "pending" }),
      c("blocks"),
      db.collection("uploads").aggregate([{ $group: { _id: "$purpose", count: { $sum: 1 }, bytes: { $sum: "$size" } } }]).toArray(),
      db
        .collection("users")
        .aggregate([
          { $match: { createdAt: { $gte: since(30) } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ])
        .toArray(),
      db
        .collection("entries")
        .aggregate([
          { $group: { _id: "$owner", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 5 },
          { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "u" } },
          { $project: { count: 1, username: { $first: "$u.username" }, name: { $first: "$u.name" } } },
        ])
        .toArray(),
      db.collection("entries").aggregate([{ $group: { _id: "$kind", count: { $sum: 1 } } }]).toArray(),
    ]);
  return Response.json({
    counts: { users, active7, banned, entries, workflows, roadmaps, contributions, notes, follows, pending, blocks },
    uploads: uploadAgg.map((u) => ({ purpose: u._id, count: u.count, bytes: u.bytes })),
    signups: signups.map((s) => ({ date: s._id, count: s.count })),
    topUsers,
    kinds: kinds.map((k) => ({ kind: k._id, count: k.count })),
  });
});
