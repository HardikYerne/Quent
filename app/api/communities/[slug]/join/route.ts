import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { addMember, cmembers, loadCommunity, removeMember } from "@/lib/server/communities";
import { readJson, str } from "@/lib/server/sanitize";
import type { InviteDoc } from "@/lib/server/types";

type Ctx = { params: Promise<{ slug: string }> };

/** Join: public communities directly, private ones with a valid invite code. */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`join:${user._id}`, 60, 3600);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  if (member) return Response.json({ ok: true });
  if (c.visibility === "private") {
    const code = str((await readJson(req, 1000)).invite, 40);
    const inv = code
      ? await db
          .collection<InviteDoc>("invites")
          .findOneAndUpdate(
            { _id: code, community: c._id, expiresAt: { $gt: new Date() }, $expr: { $lt: ["$uses", "$maxUses"] } },
            { $inc: { uses: 1 } },
          )
      : null;
    if (!inv) throw new HttpError(403, "This invite link is invalid or has expired.");
  }
  await addMember(db, c, user._id, "member");
  return Response.json({ ok: true });
});

/** Leave. The owner must hand over ownership first (or delete the community). */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  if (!member) return Response.json({ ok: true });
  if (member.role === "owner") {
    const others = await cmembers(db).countDocuments({ community: c._id, user: { $ne: user._id } });
    throw new HttpError(400, others ? "Make someone else the owner before leaving." : "You're the only member — delete the community instead.");
  }
  await removeMember(db, c, user._id);
  return Response.json({ ok: true });
});
