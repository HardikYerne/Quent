import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { cards, findByUsername } from "@/lib/server/people";
import { readJson, str } from "@/lib/server/sanitize";
import { canViewProfile, relation } from "@/lib/server/social";
import type { FollowDoc } from "@/lib/server/types";

/** ?user=username&type=followers|following — lists are visible to whoever can view the profile. */
export const GET = handler(async (req: Request) => {
  const { user, db } = await requireUser();
  const sp = new URL(req.url).searchParams;
  const type = sp.get("type") === "following" ? "following" : "followers";
  const target = sp.get("user") ? await findByUsername(db, sp.get("user")!) : user;
  if (!target) throw new HttpError(404, "User not found");
  if (target._id !== user._id && !canViewProfile(target, await relation(db, user._id, target._id))) {
    throw new HttpError(403, "This account is private.");
  }
  const rows = await db
    .collection<FollowDoc>("follows")
    .find(type === "followers" ? { to: target._id, status: "accepted" } : { from: target._id, status: "accepted" })
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
  const ids = rows.map((r) => (type === "followers" ? r.from : r.to));
  return Response.json({ users: await cards(db, user._id, ids) });
});

/** Remove someone from your followers. */
export const DELETE = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 1000);
  await db.collection("follows").deleteOne({ from: str(body.userId, 64), to: user._id });
  return Response.json({ ok: true });
});
