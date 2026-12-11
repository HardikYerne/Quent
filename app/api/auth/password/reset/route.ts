import { assertSameOrigin, clientIp, createSession, handler, HttpError, rateLimit, selfView } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { assertGoodPassword, consumeCode, findByIdentifier, revokeSessions, setPassword } from "@/lib/server/password";
import { readJson, str } from "@/lib/server/sanitize";

/** Finish a reset: check the code, set the new password, sign out every other session, sign in here. */
export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  await rateLimit(`reset-ip:${clientIp(req)}`, 30, 3600);
  const body = await readJson(req, 2000);
  const identifier = str(body.identifier, 254).trim().toLowerCase().replace(/^@/, "");
  const code = str(body.code, 12).replace(/\D/g, "");
  const password = typeof body.password === "string" ? body.password : "";
  const confirm = typeof body.confirm === "string" ? body.confirm : "";
  if (!identifier || code.length !== 6) throw new HttpError(400, "Enter the 6-digit code.");
  if (password !== confirm) throw new HttpError(400, "The passwords don't match.");

  const db = await getDb();
  const user = await findByIdentifier(db, identifier);
  if (!user || user.banned) throw new HttpError(400, "That code has expired. Request a new one.");
  assertGoodPassword(password, { email: user.email, username: user.username });
  await consumeCode(db, "password_resets", user._id, code);

  await setPassword(db, user._id, password);
  await revokeSessions(db, user._id);
  await createSession(db, user._id, req);
  return Response.json({ user: selfView({ ...user, hasPassword: true }) });
});
