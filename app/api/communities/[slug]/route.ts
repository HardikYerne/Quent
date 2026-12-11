import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { convs, msgs } from "@/lib/server/chat";
import { atLeast, cmembers, communities, communityView, loadCommunity, requireRole } from "@/lib/server/communities";
import { oneOf, readJson, str } from "@/lib/server/sanitize";
import type { InviteDoc } from "@/lib/server/types";
import { isKnownTech } from "@/lib/technologies";

type Ctx = { params: Promise<{ slug: string }> };

/**
 * A community. Members get its channels (with unread counts); others get the public "about" view.
 * Private communities are only visible to members or with a valid ?invite= code.
 */
export const GET = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  const invite = new URL(req.url).searchParams.get("invite");
  let validInvite = false;
  if (!member && invite) {
    const inv = await db.collection<InviteDoc>("invites").findOne({ _id: invite.slice(0, 40), community: c._id });
    validInvite = Boolean(inv && inv.expiresAt > new Date() && inv.uses < inv.maxUses);
  }
  if (!member && c.visibility === "private" && !validInvite) throw new HttpError(404, "Community not found");

  const channels = await convs(db)
    .find({ community: c._id }, { projection: { name: 1, description: 1, readOnly: 1, members: { $elemMatch: { id: user._id } }, createdAt: 1, last: 1 } })
    .sort({ createdAt: 1 })
    .toArray();
  return Response.json({
    community: communityView(c),
    role: member?.role ?? null,
    canJoin: !member && (c.visibility === "public" || validInvite),
    channels: channels.map((ch) => ({
      id: ch._id,
      name: ch.name,
      topic: ch.description,
      readOnly: Boolean(ch.readOnly),
      unread: member ? (ch.members?.[0]?.unread ?? 0) : 0,
      lastAt: ch.last?.createdAt ?? null,
    })),
  });
});

/** Edit name, description, visibility or technology (admins). */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  requireRole(member, "admin", "edit the community");
  const body = await readJson(req, 5000);
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if ("name" in body) {
    const name = str(body.name, 60).trim();
    if (name.length < 3) throw new HttpError(400, "The name needs 3+ characters.");
    set.name = name;
  }
  if ("description" in body) set.description = str(body.description, 500).trim();
  if ("visibility" in body) set.visibility = oneOf(body.visibility, ["public", "private"] as const, c.visibility);
  if ("tech" in body) {
    const t = str(body.tech, 80);
    set.tech = t && isKnownTech(t) ? t : null;
  }
  await communities(db).updateOne({ _id: c._id }, { $set: set });
  return Response.json({ ok: true });
});

/** Delete the community, its channels and their messages (owner only). */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  if (!atLeast(member?.role, "owner")) throw new HttpError(403, "Only the owner can delete the community.");
  const chans = await convs(db).find({ community: c._id }, { projection: { _id: 1 } }).toArray();
  await Promise.all([
    msgs(db).deleteMany({ conv: { $in: chans.map((x) => x._id) } }),
    convs(db).deleteMany({ community: c._id }),
    cmembers(db).deleteMany({ community: c._id }),
    db.collection("invites").deleteMany({ community: c._id }),
    communities(db).deleteOne({ _id: c._id }),
  ]);
  return Response.json({ ok: true });
});
