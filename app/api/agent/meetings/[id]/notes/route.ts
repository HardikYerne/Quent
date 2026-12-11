import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { meetingNotes } from "@/lib/server/agent";
import { loadMeeting, meetings } from "@/lib/server/meetings";

export const maxDuration = 120;
type Ctx = { params: Promise<{ id: string }> };

/** The host's assistant writes notes from the captions people chose to share. */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  if (m.host !== user._id) throw new HttpError(403, "Only the host's assistant can write notes for this meeting.");
  if (!m.notetaker) throw new HttpError(400, "Turn on the AI notetaker first, so everyone in the call knows.");
  await rateLimit(`notes:${user._id}`, 20, 3600);
  const n = await meetingNotes(db, m);
  const notes = { ...n, at: new Date(), by: user._id };
  await meetings(db).updateOne({ _id: m._id }, { $set: { notes } });
  return Response.json({ notes });
});
