import { handler, requireUser } from "@/lib/server/auth";
import { actions, actionView } from "@/lib/server/agent";

/** Activity log: everything the assistant proposed and what you decided. */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const rows = await actions(db).find({ owner: user._id }).sort({ createdAt: -1 }).limit(100).toArray();
  return Response.json({ actions: rows.map(actionView) }, { headers: { "Cache-Control": "no-store" } });
});
