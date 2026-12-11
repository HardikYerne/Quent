import { handler, requireUser } from "@/lib/server/auth";
import { convs, markDelivered, touchPresence } from "@/lib/server/chat";

/** Unread counts for the nav bar (polled). Polling also marks waiting chat messages delivered and keeps you "online". */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const [notifications, requests, chatRows] = await Promise.all([
    db.collection("notifications").countDocuments({ to: user._id, read: false }),
    db.collection("follows").countDocuments({ to: user._id, status: "pending" }),
    convs(db)
      .aggregate<{ n: number }>([
        { $match: { type: { $ne: "channel" }, members: { $elemMatch: { id: user._id, unread: { $gt: 0 }, muted: { $ne: true } } } } },
        { $unwind: "$members" },
        { $match: { "members.id": user._id } },
        { $group: { _id: null, n: { $sum: "$members.unread" } } },
      ])
      .toArray(),
    markDelivered(db, user._id),
    touchPresence(db, user._id),
  ]);
  return Response.json({ notifications, requests, chat: chatRows[0]?.n ?? 0 }, { headers: { "Cache-Control": "no-store" } });
});
