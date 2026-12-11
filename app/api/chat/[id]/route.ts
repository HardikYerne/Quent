import { handler, HttpError, requireUser } from "@/lib/server/auth";
import {
  canReach,
  conversationView,
  convs,
  hiddenIds,
  isAdmin,
  loadConversation,
  markRead,
  memberCards,
  messageView,
  msgs,
  systemMessage,
  touchPresence,
} from "@/lib/server/chat";
import { findById } from "@/lib/server/people";
import { bool, readJson, str } from "@/lib/server/sanitize";
import type { MessageDoc } from "@/lib/server/types";

type Ctx = { params: Promise<{ id: string }> };
const PAGE = 50;

/** A conversation and its latest messages (or older ones with ?before=ISO). Opening it marks it read. */
export const GET = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const { conv, me } = await loadConversation(db, user._id, (await ctx.params).id);
  const before = new URL(req.url).searchParams.get("before");
  const hidden = new Set(await hiddenIds(db, user._id));
  if (conv.type === "dm" && conv.memberIds.some((m) => m !== user._id && hidden.has(m))) throw new HttpError(404, "Conversation not found");

  const filter: Record<string, unknown> = { conv: conv._id, from: { $nin: [...hidden] } };
  if (before && !Number.isNaN(Date.parse(before))) filter.createdAt = { $lt: new Date(before) };
  const page = await msgs(db)
    .find(filter as never)
    .sort({ createdAt: -1 })
    .limit(PAGE + 1)
    .toArray();
  const more = page.length > PAGE;
  const messages = page.slice(0, PAGE).reverse();

  if (!before) await Promise.all([markRead(db, conv._id, user._id), touchPresence(db, user._id)]);
  const fresh = before ? conv : ((await convs(db).findOne({ _id: conv._id })) ?? conv);
  const people = await memberCards(db, fresh.memberIds);

  // In a direct chat, say whether you can still write (privacy or blocks may have changed).
  let canSend = !(fresh.readOnly && !isAdmin(me));
  let reason = canSend ? "" : "Only moderators can post in this channel.";
  if (fresh.type === "dm") {
    const otherId = fresh.memberIds.find((m) => m !== user._id)!;
    const other = await findById(db, otherId);
    if (!other) {
      canSend = false;
      reason = "This account no longer exists.";
    } else {
      const { rel, ok } = await canReach(db, user._id, other);
      const theyWrote = ok ? true : Boolean(await msgs(db).findOne({ conv: conv._id, from: otherId, kind: { $ne: "system" } }, { projection: { _id: 1 } }));
      canSend = !rel.blocked && !rel.blockedBy && (ok || theyWrote);
      if (rel.blocked) reason = `You blocked ${other.name}. Unblock them in Settings to message again.`;
      else if (!canSend) reason = `${other.name} only accepts messages from people they're connected with.`;
    }
  }

  return Response.json(
    {
      conversation: conversationView(fresh, user._id, people, hidden),
      messages: messages.map((m: MessageDoc) => messageView(m, user._id)),
      more,
      canSend,
      reason,
      now: new Date(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/** Rename / describe a group (admins), or mute it for yourself. */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { conv, me } = await loadConversation(db, user._id, (await ctx.params).id);
  const body = await readJson(req, 5000);

  if ("muted" in body) {
    await convs(db).updateOne({ _id: conv._id, "members.id": user._id }, { $set: { "members.$.muted": bool(body.muted) } });
  }
  if ("name" in body || "description" in body) {
    if (conv.type !== "group") throw new HttpError(400, "Only groups can be renamed.");
    if (!isAdmin(me)) throw new HttpError(403, "Only group admins can change this.");
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if ("name" in body) {
      const name = str(body.name, 80).trim();
      if (!name) throw new HttpError(400, "The group needs a name.");
      set.name = name;
      if (name !== conv.name) await systemMessage(db, conv, user._id, `${user.name} renamed the group to “${name}”`);
    }
    if ("description" in body) set.description = str(body.description, 300).trim();
    await convs(db).updateOne({ _id: conv._id }, { $set: set });
  }
  return Response.json({ ok: true });
});

/** Leave a group. If the owner leaves, the longest-standing admin (or member) takes over. */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { conv, me } = await loadConversation(db, user._id, (await ctx.params).id);
  if (conv.type !== "group") throw new HttpError(400, "You can't leave a direct chat. Block the person instead.");
  const rest = conv.members.filter((m) => m.id !== user._id);
  if (!rest.length) {
    await Promise.all([convs(db).deleteOne({ _id: conv._id }), msgs(db).deleteMany({ conv: conv._id })]);
    return Response.json({ ok: true });
  }
  await convs(db).updateOne({ _id: conv._id }, { $pull: { members: { id: user._id }, memberIds: user._id }, $set: { updatedAt: new Date() } });
  if (me.role === "owner") {
    const heir = [...rest].sort((a, b) => (a.role === "admin" ? 0 : 1) - (b.role === "admin" ? 0 : 1) || +a.joinedAt - +b.joinedAt)[0];
    await convs(db).updateOne({ _id: conv._id, "members.id": heir.id }, { $set: { "members.$.role": "owner" } });
  }
  await systemMessage(db, conv, user._id, `${user.name} left the group`);
  return Response.json({ ok: true });
});
