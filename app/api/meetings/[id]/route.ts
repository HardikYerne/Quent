import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { loadMeeting, meetings, meetingView } from "@/lib/server/meetings";
import { bool, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  return Response.json({ meeting: await meetingView(db, m, user._id) }, { headers: { "Cache-Control": "no-store" } });
});

/**
 * Host controls: { title, description, scheduledFor, notetaker, end: true }.
 * Turning the AI notetaker on is shown to everyone in the call.
 */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  if (m.host !== user._id) throw new HttpError(403, "Only the host can change the meeting.");
  const body = await readJson(req, 5000);
  const set: Record<string, unknown> = {};
  if ("title" in body) set.title = str(body.title, 100).trim() || m.title;
  if ("description" in body) set.description = str(body.description, 1000).trim();
  if ("scheduledFor" in body) {
    const w = str(body.scheduledFor, 40);
    set.scheduledFor = w && !Number.isNaN(Date.parse(w)) ? new Date(w) : null;
  }
  if ("notetaker" in body) set.notetaker = bool(body.notetaker);
  if (body.end === true) Object.assign(set, { status: "ended", endedByHost: true, endedAt: new Date(), participants: [], assist: { sharer: null, granted: [], requests: [] } });
  await meetings(db).updateOne({ _id: m._id }, { $set: set });
  return Response.json({ ok: true });
});
