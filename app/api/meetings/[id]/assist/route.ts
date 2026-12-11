import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { activeParticipants, loadMeeting, meetings } from "@/lib/server/meetings";
import { oneOf, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Remote assistance, separately permissioned from screen sharing:
 *   request — ask the person sharing their screen to let you point/annotate on it
 *   grant / deny / revoke { userId } — the sharer decides, and can take it back at any time
 * Browsers can't control another computer; "assist" means a live pointer and highlights drawn
 * over the shared screen for everyone in the call.
 */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  const body = await readJson(req, 1000);
  const action = oneOf(body.action, ["request", "grant", "deny", "revoke"] as const, "request");
  const sharer = m.assist.sharer;
  if (!sharer || !activeParticipants(m).some((p) => p.id === sharer)) throw new HttpError(400, "Nobody is sharing their screen.");

  if (action === "request") {
    if (sharer === user._id) throw new HttpError(400, "You're the one sharing.");
    await meetings(db).updateOne({ _id: m._id }, { $addToSet: { "assist.requests": user._id } });
    return Response.json({ ok: true });
  }
  if (sharer !== user._id) throw new HttpError(403, "Only the person sharing can decide.");
  const target = str(body.userId, 64);
  if (action === "grant") await meetings(db).updateOne({ _id: m._id }, { $addToSet: { "assist.granted": target }, $pull: { "assist.requests": target } });
  else if (action === "deny") await meetings(db).updateOne({ _id: m._id }, { $pull: { "assist.requests": target } });
  else await meetings(db).updateOne({ _id: m._id }, { $pull: { "assist.granted": target } });
  return Response.json({ ok: true });
});
