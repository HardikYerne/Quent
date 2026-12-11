import { handler, requireUser } from "@/lib/server/auth";
import { cards, escapeRegex } from "@/lib/server/people";
import { hiddenIds } from "@/lib/server/social";
import type { FollowDoc, UserDoc } from "@/lib/server/types";

/** People you're connected with (either of you follows the other) — the ones you can chat with or add to groups. */
export const GET = handler(async (req: Request) => {
  const { user, db } = await requireUser();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 50);
  const [follows, hidden] = await Promise.all([
    db
      .collection<FollowDoc>("follows")
      .find({ status: "accepted", $or: [{ from: user._id }, { to: user._id }] })
      .limit(2000)
      .toArray(),
    hiddenIds(db, user._id),
  ]);
  const blocked = new Set(hidden);
  let ids = [...new Set(follows.map((f) => (f.from === user._id ? f.to : f.from)))].filter((i) => !blocked.has(i));
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    const matches = await db
      .collection<UserDoc>("users")
      .find({ _id: { $in: ids }, $or: [{ name: re }, { username: re }] }, { projection: { _id: 1 } })
      .limit(50)
      .toArray();
    ids = matches.map((m) => m._id);
  }
  const people = await cards(db, user._id, ids.slice(0, 200));
  // users who don't accept messages from anyone can't be added
  const closed = new Set(
    (await db.collection<UserDoc>("users").find({ _id: { $in: ids.slice(0, 200) }, "privacy.notes": "nobody" }, { projection: { _id: 1 } }).toArray()).map((u) => u._id),
  );
  return Response.json({ users: people.filter((p) => !closed.has(p.id)).sort((a, b) => a.name.localeCompare(b.name)) });
});
