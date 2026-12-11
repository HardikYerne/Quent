import { assertSameOrigin, clientIp, createSession, handler, HttpError, rateLimit, safeEqual, selfView, sha256, upsertUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { readJson, str } from "@/lib/server/sanitize";

/** Step 2 of email sign-in: check the code, then create the account (if new) and a session. */
export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  await rateLimit(`verify-ip:${clientIp(req)}`, 30, 3600);
  const body = await readJson(req, 2000);
  const email = str(body.email, 254).trim().toLowerCase();
  const code = str(body.code, 12).replace(/\D/g, "");
  if (!email || code.length !== 6) throw new HttpError(400, "Enter the 6-digit code.");

  const db = await getDb();
  const otps = db.collection("otps");
  const otp = await otps.findOne({ _id: email as never });
  if (!otp || otp.expiresAt < new Date()) throw new HttpError(400, "That code has expired. Request a new one.");
  if (otp.attempts >= 5) {
    await otps.deleteOne({ _id: email as never });
    throw new HttpError(429, "Too many wrong codes. Request a new one.");
  }
  const ok = safeEqual(otp.hash, sha256(`${email}:${code}:${process.env.AUTH_SECRET ?? ""}`));
  if (!ok) {
    await otps.updateOne({ _id: email as never }, { $inc: { attempts: 1 } });
    throw new HttpError(400, "Wrong code. Check the email and try again.");
  }
  await otps.deleteOne({ _id: email as never });
  const user = await upsertUser(db, { email, provider: "email" });
  await createSession(db, user._id, req);
  return Response.json({ user: selfView(user) });
});
