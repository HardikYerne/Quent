import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { canReach, convs, isAdmin, loadConversation, MAX_GROUP_MEMBERS, newMember, systemMessage } from "@/lib/server/chat";
import { findById } from "@/lib/server/people";
import { arr, id as cleanId, oneOf, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

async function group(req: Request, ctx: Ctx) {
  const { user, db } = await requireUser(req);
  const { conv, me } = await loadConversation(db, user._id, (await ctx.params).id);
  if (conv.type !== "group") throw new HttpError(400, "Only groups have members to manage.");
  return { user, db, conv, me };
}

/** Add people (admins only). Each must be reachable by the admin adding them. */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db, conv, me } = await group(req, ctx);
  if (!isAdmin(me)) throw new HttpError(403, "Only group admins can add people.");
  await rateLimit(`chat-add:${user._id}`, 100, 3600);
  const ids = [...new Set(arr((await readJson(req, 10_000)).userIds, MAX_GROUP_MEMBERS, (v) => cleanId(v) || null))].filter(
    (i) => !conv.memberIds.includes(i),
  );
  if (!ids.length) throw new HttpError(400, "Pick someone who isn't in the group yet.");
  if (conv.memberIds.length + ids.length > MAX_GROUP_MEMBERS) throw new HttpError(400, `Groups can have up to ${MAX_GROUP_MEMBERS} people.`);
  const names: string[] = [];
  for (const uid of ids) {
    const target = await findById(db, uid);
    if (!target) throw new HttpError(400, "Someone you picked no longer exists.");
    if (!(await canReach(db, user._id, target)).ok) throw new HttpError(403, `You can't add ${target.name} — connect with them first.`);
    names.push(target.name);
  }
  const now = new Date();
  await convs(db).updateOne(
    { _id: conv._id },
    { $push: { members: { $each: ids.map((i) => newMember(i, "member", now)) }, memberIds: { $each: ids } }, $set: { updatedAt: now } },
  );
  await systemMessage(db, conv, user._id, `${user.name} added ${names.join(", ")}`);
  return Response.json({ ok: true });
});

/** Change someone's role (owner only): { userId, role: "admin" | "member" }. */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db, conv, me } = await group(req, ctx);
  if (me.role !== "owner") throw new HttpError(403, "Only the group owner can change roles.");
  const body = await readJson(req, 2000);
  const target = conv.members.find((m) => m.id === str(body.userId, 64));
  if (!target || target.id === user._id) throw new HttpError(400, "Pick another member.");
  const role = oneOf(body.role, ["admin", "member"] as const, "member");
  await convs(db).updateOne({ _id: conv._id, "members.id": target.id }, { $set: { "members.$.role": role, updatedAt: new Date() } });
  const who = await findById(db, target.id);
  if (who && role !== target.role) await systemMessage(db, conv, user._id, role === "admin" ? `${user.name} made ${who.name} an admin` : `${who.name} is no longer an admin`);
  return Response.json({ ok: true });
});

/** Remove someone (admins can remove members; only the owner can remove admins). */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db, conv, me } = await group(req, ctx);
  const userId = str((await readJson(req, 2000)).userId, 64);
  const target = conv.members.find((m) => m.id === userId);
  if (!target || target.id === user._id) throw new HttpError(400, "To leave the group, use Leave group.");
  const allowed = me.role === "owner" ? target.role !== "owner" : me.role === "admin" && target.role === "member";
  if (!allowed) throw new HttpError(403, "You can't remove this person.");
  await convs(db).updateOne({ _id: conv._id }, { $pull: { members: { id: target.id }, memberIds: target.id }, $set: { updatedAt: new Date() } });
  const who = await findById(db, target.id);
  await systemMessage(db, conv, user._id, `${user.name} removed ${who?.name ?? "a member"}`);
  return Response.json({ ok: true });
});
