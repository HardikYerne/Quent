import { assertSameOrigin, clientIp, handler, HttpError, rateLimit, validUsername } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { sendCode } from "@/lib/server/mail";
import { assertGoodPassword, EMAIL_RE, hashPassword, isReserved, issueCode } from "@/lib/server/password";
import { readJson, str } from "@/lib/server/sanitize";

/**
 * Create an account, step 1: check the details, hash the password and email a verification code.
 * Nothing is created until the code is confirmed (step 2), so an unverified email never owns an account.
 */
export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  const body = await readJson(req, 4000);
  const email = str(body.email, 254).trim().toLowerCase();
  const username = str(body.username, 30).trim().toLowerCase().replace(/^@/, "");
  const name = str(body.name, 60).trim();
  const password = typeof body.password === "string" ? body.password : "";
  const confirm = typeof body.confirm === "string" ? body.confirm : "";

  if (!name) throw new HttpError(400, "Enter your name.");
  if (!EMAIL_RE.test(email)) throw new HttpError(400, "Enter a valid email address.");
  if (!validUsername(username)) throw new HttpError(400, "Username: 3–20 characters, lowercase letters, numbers or _.");
  if (isReserved(username)) throw new HttpError(400, "That username is reserved.");
  assertGoodPassword(password, { email, username });
  if (password !== confirm) throw new HttpError(400, "The passwords don't match.");

  await rateLimit(`signup-ip:${clientIp(req)}`, 10, 3600);
  await rateLimit(`signup-email:${email}`, 1, 45);
  await rateLimit(`signup-email-h:${email}`, 6, 3600);

  const db = await getDb();
  const users = db.collection("users");
  if (await users.findOne({ email }, { projection: { _id: 1 } })) {
    throw new HttpError(409, "An account with this email already exists. Sign in instead, or use “Forgot password” to set a password.");
  }
  if (await users.findOne({ username }, { projection: { _id: 1 } })) throw new HttpError(409, "That username is taken.");

  const code = await issueCode(db, "pending_signups", email, { username, name, passwordHash: await hashPassword(password) });
  await sendCode(email, code, "signup");
  return Response.json({ ok: true });
});
