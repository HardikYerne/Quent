import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { convs } from "@/lib/server/chat";
import { createChannel, loadCommunity, requireRole } from "@/lib/server/communities";
import { bool, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ slug: string }> };

/** New channel: { name, topic, readOnly } (admins). */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { c, member } = await loadCommunity(db, user._id, (await ctx.params).slug);
  requireRole(member, "admin", "create channels");
  const body = await readJson(req, 2000);
  const name = str(body.name, 40).trim();
  if (!name) throw new HttpError(400, "Name the channel.");
  if ((await convs(db).countDocuments({ community: c._id })) >= 50) throw new HttpError(400, "A community can have up to 50 channels.");
  const ch = await createChannel(db, c, user._id, name, str(body.topic, 200).trim(), bool(body.readOnly));
  return Response.json({ id: ch._id });
});
