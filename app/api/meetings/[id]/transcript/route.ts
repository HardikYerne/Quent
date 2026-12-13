import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { memberCards } from "@/lib/server/chat";
import { activeParticipants, loadMeeting, meetings } from "@/lib/server/meetings";
import { readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

/** The meeting transcript (everyone who can join the meeting can read it). */
export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  const people = await memberCards(db, [...new Set(m.transcript.map((t) => t.from))]);
  return Response.json({ lines: m.transcript.map((t) => ({ name: people.get(t.from)?.name ?? "Someone", from: t.from, text: t.text, at: t.at })) });
});

/**
 * Add a transcript line. Each person's browser transcribes only their own microphone, and only
 * after they switch captions or recording on — so nobody is transcribed without choosing to be.
 */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`caption:${user._id}`, 600, 3600);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  const me = activeParticipants(m).find((p) => p.id === user._id);
  if (!me) throw new HttpError(403, "Join the call first.");
  if (!me.captions && !me.recording) throw new HttpError(403, "Turn captions or recording on first.");
  const text = str((await readJson(req, 4000)).text, 500).trim();
  if (!text) return Response.json({ ok: true });
  await meetings(db).updateOne({ _id: m._id }, { $push: { transcript: { $each: [{ from: user._id, text, at: new Date() }], $slice: -3000 } } });
  return Response.json({ ok: true });
});
