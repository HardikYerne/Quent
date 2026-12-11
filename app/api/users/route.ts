import { handler, rateLimit, requireUser } from "@/lib/server/auth";
import { cards, escapeRegex } from "@/lib/server/people";
import { hiddenIds } from "@/lib/server/social";
import type { UserDoc } from "@/lib/server/types";

/** People search by name or username. Hidden: you, blocked users, and people who opted out of search. */
export const GET = handler(async (req: Request) => {
  const { user, db } = await requireUser();
  await rateLimit(`search:${user._id}`, 120, 60);
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 50);
  const hidden = await hiddenIds(db, user._id);
  const filter: Record<string, unknown> = {
    _id: { $nin: [user._id, ...hidden] },
    banned: { $ne: true },
    "privacy.searchable": { $ne: false },
  };
  if (q) {
    const re = new RegExp(escapeRegex(q.replace(/^@/, "")), "i");
    filter.$or = [{ username: re }, { name: re }];
  }
  const found = await db
    .collection<UserDoc>("users")
    .find(filter, { projection: { _id: 1 } })
    .sort({ lastLoginAt: -1 })
    .limit(30)
    .toArray();
  return Response.json({ users: await cards(db, user._id, found.map((u) => u._id)) });
});
