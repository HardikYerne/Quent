import { handler, requireUser } from "@/lib/server/auth";
import { COLLECTIONS } from "@/lib/server/sanitize";

/** All of the signed-in user's own data, newest first. */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const names = Object.keys(COLLECTIONS) as (keyof typeof COLLECTIONS)[];
  const results = await Promise.all(
    names.map((c) =>
      db
        .collection(c)
        .find({ owner: user._id }, { projection: { _id: 0, owner: 0 } })
        .sort({ createdAt: -1 })
        .limit(20_000)
        .toArray(),
    ),
  );
  return Response.json(Object.fromEntries(names.map((c, i) => [c, results[i]])), { headers: { "Cache-Control": "no-store" } });
});
