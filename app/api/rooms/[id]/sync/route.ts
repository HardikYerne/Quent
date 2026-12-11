import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { appendUpdates, loadRoom, MAX_ROOM_BYTES, PRESENCE_MS, roomPresence, updatesSince } from "@/lib/server/rooms";
import { arr, num, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

const B64 = /^[A-Za-z0-9+/]*={0,2}$/;
const b64 = (max: number) => (x: unknown) => {
  const s = str(x, max);
  return s && s.length < max && B64.test(s) ? s : null;
};

/**
 * One round trip of live editing: { since, updates: [base64], awareness?: base64 }.
 * Stores your edits and cursor, returns everyone else's edits after `since` and their cursors.
 */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`roomsync:${user._id}`, 1200, 60);
  const r = await loadRoom(db, user._id, (await ctx.params).id);
  const body = await readJson(req, 600_000);
  const updates = arr(body.updates, 100, b64(500_000));
  if (updates.reduce((n, u) => n + u.length, 0) > 500_000) throw new HttpError(413, "Edit too large");
  if (updates.length && r.snapshot.length > MAX_ROOM_BYTES * 1.4) throw new HttpError(413, "This project is full. Remove some code or start a new room.");
  const since = num(body.since, -1, 1e12);
  const awareness = b64(20_000)(body.awareness);

  await appendUpdates(db, r, user._id, updates);
  const now = new Date();
  if (awareness) await roomPresence(db).updateOne({ room: r._id, user: user._id }, { $set: { data: awareness, at: now }, $setOnInsert: { _id: `${r._id}:${user._id}` } }, { upsert: true });

  const [diff, peers] = await Promise.all([
    updatesSince(db, r._id, since, user._id),
    roomPresence(db).find({ room: r._id, user: { $ne: user._id }, at: { $gt: new Date(Date.now() - PRESENCE_MS) } }).toArray(),
  ]);
  return Response.json(
    { ...diff, awareness: peers.map((p) => p.data), online: peers.length + 1 },
    { headers: { "Cache-Control": "no-store" } },
  );
});
