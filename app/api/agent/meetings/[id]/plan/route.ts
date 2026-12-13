import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { actions, actionView, meetingPlan, meetingPlans, meetingThread, proposeSchedule, settingsOf, type MeetingPlanDoc } from "@/lib/server/agent";
import { loadMeeting } from "@/lib/server/meetings";
import { readJson, str } from "@/lib/server/sanitize";
import type { Db } from "mongodb";

export const maxDuration = 120;
type Ctx = { params: Promise<{ id: string }> };

const view = (d: MeetingPlanDoc | null) => (d ? { plan: d.plan, qa: d.qa, updatedAt: d.updatedAt } : null);

/** The latest schedule proposal from this meeting that still waits for the owner's decision. */
async function pending(db: Db, owner: string, meeting: string) {
  const a = await actions(db).findOne({ owner, thread: meetingThread(meeting), status: "proposed" }, { sort: { createdAt: -1 } });
  return a ? actionView(a) : null;
}

/** Your own work plan from this meeting (only you can see it), any proposal waiting for you, and your settings. */
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  const s = settingsOf(user);
  return Response.json({
    plan: view(await meetingPlans(db).findOne({ _id: `${m._id}:${user._id}` })),
    action: await pending(db, user._id, m._id),
    settings: { readMeetings: s.readMeetings, autoPlan: s.autoPlan },
  });
});

/**
 * Have your agent read the meeting's transcript and build (or rebuild) your schedule of work, then
 * propose saving it. `{ auto: true }` is sent when you stop recording or leave while recording: it
 * only runs if you allowed that in the assistant's settings, and quietly skips otherwise.
 */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  const body = await readJson(req, 1000);
  const auto = body.auto === true;
  const s = settingsOf(user);
  const skip = (reason: string) => Response.json({ skipped: reason });
  if (!s.readMeetings) {
    if (auto) return skip("Your assistant isn't allowed to read meetings.");
    throw new HttpError(403, "Your assistant isn't allowed to read meetings. Turn it on in the assistant's settings.");
  }
  if (auto && !s.autoPlan) return skip("Automatic planning is off.");
  if (auto && !m.transcript.length) return skip("Nothing was recorded.");
  await rateLimit(`plan:${user._id}`, 20, 3600);
  const tz = str(body.tz, 60) || "UTC";
  const plan = await meetingPlan(db, user, m, tz);
  const now = new Date();
  const doc = await meetingPlans(db).findOneAndUpdate(
    { _id: `${m._id}:${user._id}` },
    { $set: { owner: user._id, meeting: m._id, plan, tz, updatedAt: now }, $setOnInsert: { qa: [], createdAt: now } },
    { upsert: true, returnDocument: "after" },
  );
  const action = await proposeSchedule(db, user, m, plan);
  return Response.json({ plan: view(doc), action: action ? actionView(action) : null });
});
