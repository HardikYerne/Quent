import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { cards, findById } from "@/lib/server/people";
import { readJson, str } from "@/lib/server/sanitize";

/** People you've blocked. */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const rows = await db.collection("blocks").find({ blocker: user._id }).sort({ createdAt: -1 }).toArray();
  return Response.json({ users: await cards(db, user._id, rows.map((r) => r.blocked as string)) });
});

/** Block: removes follows both ways, and hides you from each other (search, profile, notes). */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 1000);
  const target = await findById(db, str(body.userId, 64));
  if (!target || target._id === user._id) throw new HttpError(404, "User not found");
  await db.collection("blocks").updateOne(
    { blocker: user._id, blocked: target._id },
    { $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
  await Promise.all([
    db.collection("follows").deleteMany({ $or: [{ from: user._id, to: target._id }, { from: target._id, to: user._id }] }),
    db.collection("notifications").deleteMany({ $or: [{ from: user._id, to: target._id }, { from: target._id, to: user._id }] }),
  ]);
  return Response.json({ ok: true });
});

export const DELETE = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 1000);
  await db.collection("blocks").deleteOne({ blocker: user._id, blocked: str(body.userId, 64) });
  return Response.json({ ok: true });
});
