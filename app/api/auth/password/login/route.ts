import { assertSameOrigin, clientIp, createSession, handler, HttpError, rateLimit, selfView } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { credentials, dummyHash, findByIdentifier, verifyPassword } from "@/lib/server/password";
import { readJson, str } from "@/lib/server/sanitize";
import type { UserDoc } from "@/lib/server/types";

const WRONG = "Wrong email/username or password.";

/** Sign in with email-or-username and password. Same answer whether the account exists or not. */
export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  const body = await readJson(req, 2000);
  const identifier = str(body.identifier, 254).trim().toLowerCase().replace(/^@/, "");
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
  if (!identifier || !password) throw new HttpError(400, "Enter your email or username and your password.");

  await rateLimit(`pw-ip:${clientIp(req)}`, 40, 900);
  await rateLimit(`pw-id:${identifier}`, 8, 900); // slows guessing against one account

  const db = await getDb();
  const user = await findByIdentifier(db, identifier);
  const cred = user ? await credentials(db).findOne({ _id: user._id }) : null;
  // always run one hash, so response time doesn't tell whether the account exists
  const ok = await verifyPassword(password, cred?.hash ?? (await dummyHash()));
  if (!user || !cred || !ok) {
    throw new HttpError(401, user && !cred ? `${WRONG} If you signed up with Google, GitHub or an email code, use “Forgot password” to set one.` : WRONG);
  }
  if (user.banned) throw new HttpError(403, "This account has been suspended.");

  await db.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  await createSession(db, user._id, req);
  return Response.json({ user: selfView(user) });
});
