import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { cards } from "@/lib/server/people";
import { oneOf, readJson, str } from "@/lib/server/sanitize";
import { notify } from "@/lib/server/social";
import type { FollowDoc } from "@/lib/server/types";

/** Follow requests waiting for you. */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const rows = await db.collection<FollowDoc>("follows").find({ to: user._id, status: "pending" }).sort({ createdAt: -1 }).limit(200).toArray();
  return Response.json({ users: await cards(db, user._id, rows.map((r) => r.from)) });
});

/** Accept or decline a follow request. */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 1000);
  const from = str(body.userId, 64);
  const action = oneOf(body.action, ["accept", "decline"] as const, "decline");
  const follows = db.collection<FollowDoc>("follows");
  const reqDoc = await follows.findOne({ from, to: user._id, status: "pending" });
  if (!reqDoc) throw new HttpError(404, "Request not found");
  if (action === "accept") {
    await follows.updateOne({ from, to: user._id }, { $set: { status: "accepted" } });
    await notify(db, from, user._id, "follow_accepted");
  } else {
    await follows.deleteOne({ from, to: user._id });
  }
  await db.collection("notifications").deleteMany({ to: user._id, from, type: "follow_request" });
  return Response.json({ ok: true });
});
