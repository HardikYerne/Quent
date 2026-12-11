import { handler, HttpError, publicView, requireUser } from "@/lib/server/auth";
import { isKnownTech } from "@/lib/technologies";
import { findByUsername } from "@/lib/server/people";
import { canSee, canSendNote, canViewProfile, relation } from "@/lib/server/social";

/** A user's profile, filtered by their privacy settings and your relationship. */
export const GET = handler(async (_req: Request, ctx: { params: Promise<{ username: string }> }) => {
  const { user: me, db } = await requireUser();
  const target = await findByUsername(db, (await ctx.params).username);
  if (!target) throw new HttpError(404, "User not found");
  const rel = await relation(db, me._id, target._id);
  if (rel.blockedBy) throw new HttpError(404, "User not found");

  const [followers, following] = await Promise.all([
    db.collection("follows").countDocuments({ to: target._id, status: "accepted" }),
    db.collection("follows").countDocuments({ from: target._id, status: "accepted" }),
  ]);
  const visible = canViewProfile(target, rel);
  const showProjects = visible && canSee(target.privacy.projects, rel);
  const showActivity = visible && canSee(target.privacy.activity, rel);

  const [entries, days] = await Promise.all([
    showProjects
      ? db
          .collection("entries")
          .find({ owner: target._id, kind: { $ne: "note" } }, { projection: { _id: 0, owner: 0, content: 0 } })
          .sort({ updatedAt: -1 })
          .limit(200)
          .toArray()
      : [],
    showActivity
      ? db
          .collection("contributions")
          .aggregate([
            { $match: { owner: target._id } },
            { $group: { _id: "$date", count: { $sum: 1 }, manual: { $sum: { $cond: [{ $eq: ["$type", "manual"] }, 1, 0] } } } },
            { $sort: { _id: 1 } },
          ])
          .toArray()
      : [],
  ]);

  return Response.json({
    user: publicView(target),
    relation: rel,
    counts: { followers, following, projects: showProjects ? entries.length : null },
    visible,
    privateProfile: target.privacy.profile === "private",
    canNote: canSendNote(target, rel),
    favorites: visible ? (target.favorites ?? []).filter(isKnownTech) : [],
    entries: showProjects ? entries : null,
    activity: showActivity ? days.map((d) => ({ date: d._id, count: d.count, manual: d.manual })) : null,
  });
});
