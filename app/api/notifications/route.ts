import { handler, requireUser } from "@/lib/server/auth";
import { cards } from "@/lib/server/people";
import type { NotificationDoc } from "@/lib/server/types";

export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const rows = await db.collection<NotificationDoc>("notifications").find({ to: user._id }).sort({ createdAt: -1 }).limit(50).toArray();
  const people = await cards(db, user._id, [...new Set(rows.map((r) => r.from))]);
  const byId = new Map(people.map((p) => [p.id, p]));
  return Response.json({
    notifications: rows
      .filter((r) => byId.has(r.from))
      .map((r) => ({ id: r._id, type: r.type, read: r.read, createdAt: r.createdAt, from: byId.get(r.from) })),
  });
});

/** Mark all as read. */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await db.collection("notifications").updateMany({ to: user._id, read: false }, { $set: { read: true } });
  return Response.json({ ok: true });
});
