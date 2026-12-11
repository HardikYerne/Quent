import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { loadRoom, roomPresence, rooms, roomUpdates, roomView } from "@/lib/server/rooms";
import { readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser();
  const r = await loadRoom(db, user._id, (await ctx.params).id);
  return Response.json({ room: await roomView(db, r, user._id) }, { headers: { "Cache-Control": "no-store" } });
});

/** Owner: rename. */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const r = await loadRoom(db, user._id, (await ctx.params).id);
  if (r.owner !== user._id) throw new HttpError(403, "Only the owner can rename this room.");
  const body = await readJson(req, 2000);
  const title = str(body.title, 80).trim();
  if (title) await rooms(db).updateOne({ _id: r._id }, { $set: { title } });
  return Response.json({ ok: true });
});

/** Owner: delete the room and its history. */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  const r = await loadRoom(db, user._id, (await ctx.params).id);
  if (r.owner !== user._id) throw new HttpError(403, "Only the owner can delete this room.");
  await Promise.all([rooms(db).deleteOne({ _id: r._id }), roomUpdates(db).deleteMany({ room: r._id }), roomPresence(db).deleteMany({ room: r._id })]);
  return Response.json({ ok: true });
});
