import { handler, randomToken, rateLimit, requireUser } from "@/lib/server/auth";
import { loadCommunity, requireRole } from "@/lib/server/communities";
import { num, readJson } from "@/lib/server/sanitize";
import type { InviteDoc } from "@/lib/server/types";

type Ctx = { params: Promise<{ slug: string }> };

/** Create an invite link: { days (1–30), maxUses (1–500) } (admins). */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`invite:${user._id}`, 50, 3600);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  requireRole(member, "admin", "create invite links");
  const body = await readJson(req, 500);
  const days = Math.round(num(body.days, 1, 30)) || 7;
  const inv: InviteDoc = {
    _id: randomToken(9),
    community: c._id,
    createdBy: user._id,
    uses: 0,
    maxUses: Math.round(num(body.maxUses, 1, 500)) || 50,
    expiresAt: new Date(Date.now() + days * 864e5),
    createdAt: new Date(),
  };
  await db.collection<InviteDoc>("invites").insertOne(inv);
  return Response.json({ code: inv._id, url: `/communities/${c.slug}?invite=${inv._id}`, expiresAt: inv.expiresAt, maxUses: inv.maxUses });
});
