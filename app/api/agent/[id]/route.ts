import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { threads, threadView } from "@/lib/server/agent";
import { id as cleanId } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const t = await threads(db).findOne({ _id: cleanId((await ctx.params).id), owner: user._id });
  if (!t) throw new HttpError(404, "Conversation not found");
  return Response.json({ thread: await threadView(db, t) }, { headers: { "Cache-Control": "no-store" } });
});

/** Delete a conversation. Its approval history stays in the activity log. */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  await threads(db).deleteOne({ _id: cleanId((await ctx.params).id), owner: user._id });
  return Response.json({ ok: true });
});
