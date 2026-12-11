import { handler, HttpError, publicView, requireUser } from "@/lib/server/auth";
import { findByUsername } from "@/lib/server/people";
import { id as cleanId } from "@/lib/server/sanitize";
import { canSee, canViewProfile, relation } from "@/lib/server/social";

/** One project of another user, if their privacy settings allow you to see it. */
export const GET = handler(async (_req: Request, ctx: { params: Promise<{ username: string; id: string }> }) => {
  const { user: me, db } = await requireUser();
  const p = await ctx.params;
  const target = await findByUsername(db, p.username);
  if (!target) throw new HttpError(404, "Not found");
  const rel = await relation(db, me._id, target._id);
  if (!canViewProfile(target, rel) || !canSee(target.privacy.projects, rel)) throw new HttpError(404, "Not found");
  const entry = await db.collection("entries").findOne({ owner: target._id, id: cleanId(p.id), kind: { $ne: "note" } }, { projection: { _id: 0, owner: 0 } });
  if (!entry) throw new HttpError(404, "Not found");
  return Response.json({ user: publicView(target), entry });
});
