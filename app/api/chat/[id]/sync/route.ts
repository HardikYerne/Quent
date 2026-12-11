import { handler, requireUser } from "@/lib/server/auth";
import { conversationView, convs, hiddenIds, loadConversation, markRead, memberCards, messageView, msgs, touchPresence } from "@/lib/server/chat";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Live updates for an open conversation, polled by the client every ~1.5s:
 * messages created/edited/deleted since `since`, receipts, typing and presence.
 * `read=1` (tab visible) marks the conversation read.
 *
 * This is the one place a push service (Ably, Pusher, a WebSocket server) would replace.
 */
export const GET = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const { conv } = await loadConversation(db, user._id, (await ctx.params).id);
  const sp = new URL(req.url).searchParams;
  const sinceRaw = sp.get("since");
  // 3s overlap so clock skew between server instances can't drop a message; the client de-duplicates by id.
  const since = sinceRaw && !Number.isNaN(Date.parse(sinceRaw)) ? new Date(Date.parse(sinceRaw) - 3000) : new Date(Date.now() - 60_000);
  const hidden = new Set(await hiddenIds(db, user._id));

  const changed = await msgs(db)
    .find({ conv: conv._id, updatedAt: { $gt: since }, from: { $nin: [...hidden] } })
    .sort({ createdAt: 1 })
    .limit(200)
    .toArray();
  await Promise.all([sp.get("read") === "1" ? markRead(db, conv._id, user._id) : Promise.resolve(), touchPresence(db, user._id)]);
  const fresh = (await convs(db).findOne({ _id: conv._id })) ?? conv;
  const people = await memberCards(db, fresh.memberIds);
  return Response.json(
    { conversation: conversationView(fresh, user._id, people, hidden), messages: changed.map((m) => messageView(m, user._id)), now: new Date() },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/** "Typing…" signal: the composer calls this at most every 3s while the user types. */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const { conv } = await loadConversation(db, user._id, (await ctx.params).id);
  await convs(db).updateOne({ _id: conv._id }, { $set: { [`typing.${user._id}`]: new Date() } });
  return Response.json({ ok: true });
});
