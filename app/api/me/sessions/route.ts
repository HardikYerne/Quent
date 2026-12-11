import { currentSessionId, handler, requireUser } from "@/lib/server/auth";
import { revokeSessions } from "@/lib/server/password";

/** How many devices are signed in. */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const count = await db.collection("sessions").countDocuments({ userId: user._id, expiresAt: { $gt: new Date() } });
  return Response.json({ count });
});

/** Sign out every other device. */
export const DELETE = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const here = await currentSessionId();
  await revokeSessions(db, user._id, here ?? undefined);
  return Response.json({ ok: true });
});
