import { handler, requireUser } from "@/lib/server/auth";
import { settingsOf } from "@/lib/server/agent";
import { readJson } from "@/lib/server/sanitize";
import type { UserDoc } from "@/lib/server/types";

/** What the assistant may read, and whether it plans from your recordings: { readChats?, readMeetings?, readRooms?, autoPlan? }. */
export const PATCH = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 2000);
  const next = { ...settingsOf(user) };
  for (const k of ["readChats", "readMeetings", "readRooms", "autoPlan"] as const) if (typeof body[k] === "boolean") next[k] = body[k];
  await db.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: { agent: next } });
  return Response.json({ settings: next });
});
