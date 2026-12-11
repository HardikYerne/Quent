import { randomInt } from "node:crypto";
import { assertSameOrigin, clientIp, handler, HttpError, rateLimit, sha256 } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { sendLoginCode } from "@/lib/server/mail";
import { readJson, str } from "@/lib/server/sanitize";

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

/** Step 1 of email sign-in: email a 6-digit code (valid 10 minutes, 5 tries). */
export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  const body = await readJson(req, 2000);
  const email = str(body.email, 254).trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, "Enter a valid email address.");

  await rateLimit(`otp-ip:${clientIp(req)}`, 10, 3600);
  await rateLimit(`otp-email:${email}`, 1, 45); // one code per 45 s
  await rateLimit(`otp-email-h:${email}`, 6, 3600);

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const db = await getDb();
  await db.collection("otps").replaceOne(
    { _id: email as never },
    { hash: sha256(`${email}:${code}:${process.env.AUTH_SECRET ?? ""}`), attempts: 0, expiresAt: new Date(Date.now() + 10 * 60_000) },
    { upsert: true },
  );
  await sendLoginCode(email, code);
  return Response.json({ ok: true });
});
