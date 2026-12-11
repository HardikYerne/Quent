import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { memberCards } from "@/lib/server/chat";
import { cmembers, communities, loadCommunity, outranks, removeMember, requireRole, setRole } from "@/lib/server/communities";
import { oneOf, readJson, str } from "@/lib/server/sanitize";
import type { CommunityRole } from "@/lib/server/types";

type Ctx = { params: Promise<{ slug: string }> };
const ORDER: CommunityRole[] = ["owner", "admin", "moderator", "member"];

/** Members with roles and presence (members only). */
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  if (!member) throw new HttpError(403, "Join the community to see its members.");
  const rows = await cmembers(db).find({ community: c._id }).limit(2000).toArray();
  const people = await memberCards(db, rows.map((r) => r.user));
  return Response.json({
    members: rows
      .filter((r) => people.has(r.user))
      .map((r) => ({ user: people.get(r.user)!, role: r.role, joinedAt: r.joinedAt }))
      .sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || Number(b.user.online) - Number(a.user.online) || a.user.name.localeCompare(b.user.name)),
  });
});

/**
 * Change a role: { userId, role }. You can only manage people below you and only grant roles below
 * your own — except the owner, who can hand over ownership (becoming an admin).
 */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  requireRole(member, "admin", "change roles");
  const body = await readJson(req, 1000);
  const target = await cmembers(db).findOne({ community: c._id, user: str(body.userId, 64) });
  if (!target || target.user === user._id) throw new HttpError(400, "Pick another member.");
  const role = oneOf(body.role, ["owner", "admin", "moderator", "member"] as const, "member");
  if (role === "owner") {
    if (member!.role !== "owner") throw new HttpError(403, "Only the owner can transfer ownership.");
    await setRole(db, c, target.user, "owner");
    await setRole(db, c, user._id, "admin");
    await communities(db).updateOne({ _id: c._id }, { $set: { ownerId: target.user } });
    return Response.json({ ok: true });
  }
  if (!outranks(member!.role, target.role) || !outranks(member!.role, role)) throw new HttpError(403, "You can't give or change that role.");
  await setRole(db, c, target.user, role);
  return Response.json({ ok: true });
});

/** Remove someone below you (moderators and up). */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  requireRole(member, "moderator", "remove members");
  const target = await cmembers(db).findOne({ community: c._id, user: str((await readJson(req, 1000)).userId, 64) });
  if (!target || target.user === user._id) throw new HttpError(400, "Pick another member.");
  if (!outranks(member!.role, target.role)) throw new HttpError(403, "You can't remove this person.");
  await removeMember(db, c, target.user);
  return Response.json({ ok: true });
});
