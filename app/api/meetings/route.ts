import { handler, HttpError, randomToken, rateLimit, requireUser } from "@/lib/server/auth";
import { convs, isAdmin, loadConversation, postMessage } from "@/lib/server/chat";
import { listView, meetings } from "@/lib/server/meetings";
import { id as cleanId, readJson, str } from "@/lib/server/sanitize";
import type { MeetingDoc } from "@/lib/server/types";

/**
 * Meetings you can join. ?conv= or ?community= narrow it; by default: live and upcoming meetings
 * across all your chats, groups and channels.
 */
export const GET = handler(async (req: Request) => {
  const { user, db } = await requireUser();
  const sp = new URL(req.url).searchParams;
  const myConvs = (await convs(db).find({ memberIds: user._id }, { projection: { _id: 1 } }).toArray()).map((c) => c._id);
  const access = { $or: [{ conv: { $in: myConvs } }, { host: user._id }, { invitees: user._id }] };
  const filter: Record<string, unknown> = { ...access };
  if (sp.get("conv")) filter.conv = cleanId(sp.get("conv"));
  if (sp.get("community")) filter.community = cleanId(sp.get("community"));
  if (!sp.get("conv") && !sp.get("community")) filter.status = { $ne: "ended" };
  const rows = await meetings(db)
    .find(filter as never)
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();
  const now = Date.now();
  return Response.json({
    meetings: rows
      .map(listView)
      // drop stale "scheduled" meetings more than a day in the past that never started
      .filter((m) => m.status !== "scheduled" || !m.scheduledFor || +new Date(m.scheduledFor) > now - 864e5),
  });
});

/**
 * Start or schedule a meeting in a chat, group or channel: { conv, title, description?, scheduledFor? }.
 * Posts an invitation card into that conversation so everyone there can join.
 */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`meeting:${user._id}`, 60, 3600);
  const body = await readJson(req, 5000);
  const { conv, me } = await loadConversation(db, user._id, body.conv);
  if (conv.readOnly && !isAdmin(me)) throw new HttpError(403, "Only moderators can start meetings in this channel.");
  if (conv.e2ee) throw new HttpError(400, "Calls aren't available in secret chats yet. Start one from your regular chat.");
  const when = str(body.scheduledFor, 40);
  const scheduledFor = when && !Number.isNaN(Date.parse(when)) ? new Date(when) : null;
  if (scheduledFor && +scheduledFor < Date.now() - 5 * 60_000) throw new HttpError(400, "Pick a time in the future.");
  const now = new Date();
  const m: MeetingDoc = {
    _id: randomToken(12),
    title: str(body.title, 100).trim() || (scheduledFor ? "Meeting" : "Call"),
    description: str(body.description, 1000).trim(),
    host: user._id,
    conv: conv._id,
    community: conv.community,
    invitees: [],
    scheduledFor,
    status: "scheduled",
    participants: [],
    assist: { sharer: null, granted: [], requests: [] },
    notetaker: false,
    transcript: [],
    createdAt: now,
  };
  await meetings(db).insertOne(m);
  await postMessage(db, conv, user._id, { kind: "meeting", text: m.description, meeting: { id: m._id, title: m.title, scheduledFor } });
  return Response.json({ id: m._id });
});
