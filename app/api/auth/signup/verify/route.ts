import { assertSameOrigin, clientIp, createAccount, createSession, handler, HttpError, rateLimit, selfView } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { consumeCode, credentials } from "@/lib/server/password";
import { readJson, str } from "@/lib/server/sanitize";
import type { UserDoc } from "@/lib/server/types";

/** Create an account, step 2: the emailed code proves the email; create the account and sign in. */
export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  await rateLimit(`signupv-ip:${clientIp(req)}`, 30, 3600);
  const body = await readJson(req, 2000);
  const email = str(body.email, 254).trim().toLowerCase();
  const code = str(body.code, 12).replace(/\D/g, "");
  if (!email || code.length !== 6) throw new HttpError(400, "Enter the 6-digit code.");

  const db = await getDb();
  const pending = await consumeCode<{ username: string; name: string; passwordHash: string }>(db, "pending_signups", email, code);
  const user = await createAccount(db, { email, username: pending.username, name: pending.name, provider: "password" });
  await credentials(db).insertOne({ _id: user._id, hash: pending.passwordHash, updatedAt: new Date() });
  await db.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: { hasPassword: true } });
  await createSession(db, user._id, req);
  return Response.json({ user: selfView({ ...user, hasPassword: true }) });
});
