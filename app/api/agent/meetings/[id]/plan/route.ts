import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { meetingPlan, meetingPlans, settingsOf, type MeetingPlanDoc } from "@/lib/server/agent";
import { loadMeeting } from "@/lib/server/meetings";
import { readJson, str } from "@/lib/server/sanitize";

export const maxDuration = 120;
type Ctx = { params: Promise<{ id: string }> };

const view = (d: MeetingPlanDoc | null) => (d ? { plan: d.plan, qa: d.qa, updatedAt: d.updatedAt } : null);

/** Your own work plan from this meeting (only you can see it). */
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  return Response.json({ plan: view(await meetingPlans(db).findOne({ _id: `${m._id}:${user._id}` })) });
});

/** Have your agent listen to the meeting's transcript and build (or rebuild) your schedule of work. */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  if (!settingsOf(user).readMeetings) throw new HttpError(403, "Your assistant isn't allowed to read meetings. Turn it on in the assistant's settings.");
  await rateLimit(`plan:${user._id}`, 20, 3600);
  const tz = str((await readJson(req, 1000)).tz, 60) || "UTC";
  const plan = await meetingPlan(db, user, m, tz);
  const now = new Date();
  const doc = await meetingPlans(db).findOneAndUpdate(
    { _id: `${m._id}:${user._id}` },
    { $set: { owner: user._id, meeting: m._id, plan, tz, updatedAt: now }, $setOnInsert: { qa: [], createdAt: now } },
    { upsert: true, returnDocument: "after" },
  );
  return Response.json({ plan: view(doc) });
});
