import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { meetingAnswer, meetingPlans, settingsOf } from "@/lib/server/agent";
import { loadMeeting } from "@/lib/server/meetings";
import { readJson, str } from "@/lib/server/sanitize";

export const maxDuration = 90;
type Ctx = { params: Promise<{ id: string }> };

/** Ask your agent about the meeting and your plan from it. The Q&A is private to you. */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  if (!settingsOf(user).readMeetings) throw new HttpError(403, "Your assistant isn't allowed to read meetings. Turn it on in the assistant's settings.");
  await rateLimit(`ask:${user._id}`, 60, 3600);
  const body = await readJson(req, 4000);
  const question = str(body.question, 1000).trim();
  if (!question) throw new HttpError(400, "Type a question.");
  const tz = str(body.tz, 60) || "UTC";
  const id = `${m._id}:${user._id}`;
  const doc = await meetingPlans(db).findOne({ _id: id });
  const answer = await meetingAnswer(db, user, m, doc, question, tz);
  const entry = { q: question, a: answer, at: new Date() };
  if (doc) await meetingPlans(db).updateOne({ _id: id }, { $push: { qa: { $each: [entry], $slice: -30 } } });
  return Response.json({ entry, saved: Boolean(doc) });
});
