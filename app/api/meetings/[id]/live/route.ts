import { handler, HttpError, randomToken, requireUser } from "@/lib/server/auth";
import { touchPresence } from "@/lib/server/chat";
import { activeParticipants, GONE_MS, loadMeeting, MAX_PARTICIPANTS, meetings, meetingView } from "@/lib/server/meetings";
import { arr, bool, oneOf, readJson, str } from "@/lib/server/sanitize";
import type { MeetingParticipant, SignalDoc } from "@/lib/server/types";

type Ctx = { params: Promise<{ id: string }> };

/**
 * The in-call heartbeat, called about once a second:
 *  - joins / keeps you in the call and publishes your mic/cam/screen/hand state
 *  - relays your WebRTC signals (offers, answers, ICE candidates) to other participants
 *  - returns who's here, signals addressed to you, assist state and recent captions
 * { state, signals: [{ to, kind, data }], leave?: true }
 */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const m = await loadMeeting(db, user._id, (await ctx.params).id);
  const body = await readJson(req, 300_000);
  const now = new Date();

  if (body.leave === true) {
    const rest = activeParticipants(m).filter((p) => p.id !== user._id);
    const set: Record<string, unknown> = {};
    if (m.assist.sharer === user._id) set.assist = { sharer: null, granted: [], requests: [] };
    if (!rest.length && m.status === "live") Object.assign(set, { status: "ended", endedAt: now });
    await meetings(db).updateOne({ _id: m._id }, { $pull: { participants: { id: user._id } }, ...(Object.keys(set).length ? { $set: set } : {}) });
    return Response.json({ ok: true });
  }
  // Ended by the host: everyone is sent out. Only the host can start it again (body.rejoin).
  if (m.status === "ended" && m.endedByHost && !(m.host === user._id && body.rejoin === true)) {
    return Response.json({ ended: true });
  }

  const s = (body.state ?? {}) as Record<string, unknown>;
  const state = {
    mic: bool(s.mic),
    cam: bool(s.cam),
    screen: str(s.screen, 100) || null,
    hand: bool(s.hand),
    captions: bool(s.captions),
    recording: bool(s.recording),
  };
  const active = activeParticipants(m);
  const mine = m.participants.find((p) => p.id === user._id);
  if (!mine || now.getTime() - new Date(mine.seen).getTime() >= GONE_MS) {
    if (active.filter((p) => p.id !== user._id).length >= MAX_PARTICIPANTS) throw new HttpError(409, `This call is full (${MAX_PARTICIPANTS} people).`);
    const p: MeetingParticipant = { id: user._id, joinedAt: now, seen: now, ...state };
    // drop stale entries (including an old one of mine) while joining
    await meetings(db).updateOne(
      { _id: m._id },
      {
        $set: {
          participants: [...active.filter((x) => x.id !== user._id), p],
          status: "live",
          endedByHost: false,
          ...(m.status !== "live" ? { startedAt: now } : {}),
        },
      },
    );
  } else {
    await meetings(db).updateOne(
      { _id: m._id, "participants.id": user._id },
      { $set: { "participants.$.seen": now, "participants.$.mic": state.mic, "participants.$.cam": state.cam, "participants.$.screen": state.screen, "participants.$.hand": state.hand, "participants.$.captions": state.captions, "participants.$.recording": state.recording } },
    );
  }

  // Assist follows whoever is sharing: a new sharer starts with no one allowed to point.
  if (state.screen && m.assist.sharer !== user._id && !active.some((p) => p.id !== user._id && p.screen)) {
    await meetings(db).updateOne({ _id: m._id }, { $set: { assist: { sharer: user._id, granted: [], requests: [] } } });
  } else if (!state.screen && m.assist.sharer === user._id) {
    await meetings(db).updateOne({ _id: m._id }, { $set: { assist: { sharer: null, granted: [], requests: [] } } });
  }

  // Relay outgoing signals (only to people currently in the call).
  const present = new Set(active.map((p) => p.id));
  const out = arr(body.signals, 60, (x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const to = str(o.to, 64);
    if (!present.has(to) || to === user._id) return null;
    return {
      _id: randomToken(10),
      meeting: m._id,
      from: user._id,
      to,
      kind: oneOf(o.kind, ["description", "candidate", "bye"] as const, "candidate"),
      data: str(o.data, 20_000),
      createdAt: now,
    } satisfies SignalDoc;
  });
  if (out.length) await db.collection<SignalDoc>("signals").insertMany(out);

  // Deliver signals addressed to me, once.
  const inbox = await db.collection<SignalDoc>("signals").find({ meeting: m._id, to: user._id }).sort({ createdAt: 1 }).limit(200).toArray();
  if (inbox.length) await db.collection("signals").deleteMany({ _id: { $in: inbox.map((x) => x._id) as never[] } });

  void touchPresence(db, user._id);
  const fresh = (await meetings(db).findOne({ _id: m._id })) ?? m;
  return Response.json(
    {
      meeting: await meetingView(db, fresh, user._id),
      signals: inbox.map((x) => ({ from: x.from, kind: x.kind, data: x.data })),
      captions: fresh.transcript.filter((t) => Date.now() - new Date(t.at).getTime() < 8000).map((t) => ({ from: t.from, text: t.text, at: t.at })),
      now,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
