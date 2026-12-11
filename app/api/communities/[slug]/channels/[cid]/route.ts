import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { convs, msgs } from "@/lib/server/chat";
import { loadCommunity, requireRole } from "@/lib/server/communities";
import { bool, id as cleanId, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ slug: string; cid: string }> };

async function load(req: Request, ctx: Ctx) {
  const { user, db } = await requireUser(req);
  const p = await ctx.params;
  const { c, member } = await loadCommunity(db, user._id, p.slug);
  requireRole(member, "admin", "manage channels");
  const ch = await convs(db).findOne({ _id: cleanId(p.cid), community: c._id });
  if (!ch) throw new HttpError(404, "Channel not found");
  return { db, c, ch };
}

/** Rename / change topic / toggle announcement-only. */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { db, ch } = await load(req, ctx);
  const body = await readJson(req, 2000);
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if ("name" in body) {
    const n = str(body.name, 40)
      .toLowerCase()
      .replace(/[^\w-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    if (!n) throw new HttpError(400, "Name the channel.");
    set.name = n;
  }
  if ("topic" in body) set.description = str(body.topic, 200).trim();
  if ("readOnly" in body) set.readOnly = bool(body.readOnly);
  await convs(db).updateOne({ _id: ch._id }, { $set: set });
  return Response.json({ ok: true });
});

/** Delete a channel and its messages. The last channel can't be deleted. */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { db, c, ch } = await load(req, ctx);
  if ((await convs(db).countDocuments({ community: c._id })) <= 1) throw new HttpError(400, "A community needs at least one channel.");
  await Promise.all([msgs(db).deleteMany({ conv: ch._id }), convs(db).deleteOne({ _id: ch._id })]);
  return Response.json({ ok: true });
});
