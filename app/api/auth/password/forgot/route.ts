import { assertSameOrigin, clientIp, handler, HttpError, rateLimit } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { sendCode } from "@/lib/server/mail";
import { findByIdentifier, issueCode } from "@/lib/server/password";
import { readJson, str } from "@/lib/server/sanitize";

/**
 * Forgot password: email a reset code to the account's address. Works for accounts that never had a
 * password too (that's how Google/GitHub/email-code users add one). The answer is the same either way.
 */
export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  const identifier = str((await readJson(req, 2000)).identifier, 254).trim().toLowerCase().replace(/^@/, "");
  if (!identifier) throw new HttpError(400, "Enter your email or username.");
  await rateLimit(`forgot-ip:${clientIp(req)}`, 10, 3600);
  await rateLimit(`forgot-id:${identifier}`, 1, 45);
  await rateLimit(`forgot-id-h:${identifier}`, 5, 3600);

  const db = await getDb();
  const user = await findByIdentifier(db, identifier);
  if (user && !user.banned) {
    const code = await issueCode(db, "password_resets", user._id);
    await sendCode(user.email, code, "reset");
  }
  return Response.json({ ok: true });
});
