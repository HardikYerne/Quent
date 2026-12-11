import { currentSessionId, handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { assertGoodPassword, credentials, revokeSessions, setPassword, verifyPassword } from "@/lib/server/password";
import { readJson } from "@/lib/server/sanitize";

/**
 * Set or change your password from Settings. Changing one needs the current password; setting the
 * first one (Google/GitHub/email-code accounts) doesn't, because you're already signed in.
 * Either way, your other devices are signed out.
 */
export const PUT = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`pwchange:${user._id}`, 8, 900);
  const body = await readJson(req, 2000);
  const current = typeof body.current === "string" ? body.current : "";
  const password = typeof body.password === "string" ? body.password : "";
  const confirm = typeof body.confirm === "string" ? body.confirm : "";

  const cred = await credentials(db).findOne({ _id: user._id });
  if (cred && !(await verifyPassword(current, cred.hash))) throw new HttpError(400, "Your current password is wrong.");
  assertGoodPassword(password, { email: user.email, username: user.username });
  if (password !== confirm) throw new HttpError(400, "The passwords don't match.");
  if (cred && (await verifyPassword(password, cred.hash))) throw new HttpError(400, "Pick a password you haven't used here.");

  await setPassword(db, user._id, password);
  const here = await currentSessionId();
  await revokeSessions(db, user._id, here ?? undefined);
  return Response.json({ ok: true, hasPassword: true });
});
