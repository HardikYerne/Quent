import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { findById } from "@/lib/server/people";
import { readJson, str } from "@/lib/server/sanitize";
import { notify, relation } from "@/lib/server/social";
import type { FollowDoc } from "@/lib/server/types";

/**
 * Follow someone. It starts as a request they accept — except "follow back": if they already
 * follow you, your follow is accepted straight away.
 */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`follow:${user._id}`, 60, 3600);
  const body = await readJson(req, 1000);
  const target = await findById(db, str(body.userId, 64));
  if (!target || target._id === user._id) throw new HttpError(404, "User not found");
  const rel = await relation(db, user._id, target._id);
  if (rel.blocked) throw new HttpError(400, "Unblock this user first.");
  if (rel.blockedBy) throw new HttpError(404, "User not found");
  if (rel.following !== "none") return Response.json({ status: rel.following });

  const status: FollowDoc["status"] = rel.followedBy === "accepted" ? "accepted" : "pending";
  await db.collection<FollowDoc>("follows").insertOne({ from: user._id, to: target._id, status, createdAt: new Date() } as FollowDoc);
  await notify(db, target._id, user._id, status === "accepted" ? "new_follower" : "follow_request");
  return Response.json({ status });
});

/** Unfollow, or cancel a pending request. */
export const DELETE = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 1000);
  const to = str(body.userId, 64);
  await db.collection("follows").deleteOne({ from: user._id, to });
  await db.collection("notifications").deleteMany({ to, from: user._id, type: "follow_request" });
  return Response.json({ status: "none" });
});
