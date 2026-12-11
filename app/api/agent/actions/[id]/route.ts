import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { actions, actionView } from "@/lib/server/agent";
import { id as cleanId, oneOf, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Record your decision on a proposal: { status: "done" | "rejected" | "failed", result? }.
 * Approved actions are carried out by your browser with your own permissions, then reported here.
 */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 4000);
  const status = oneOf(body.status, ["done", "rejected", "failed"] as const, "rejected");
  const a = await actions(db).findOneAndUpdate(
    { _id: cleanId((await ctx.params).id), owner: user._id, status: "proposed" },
    { $set: { status, result: str(body.result, 500), decidedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!a) throw new HttpError(409, "This proposal was already decided.");
  return Response.json({ action: actionView(a) });
});
