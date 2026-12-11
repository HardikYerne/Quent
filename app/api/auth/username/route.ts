import { clientIp, handler, rateLimit, validUsername } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { isReserved } from "@/lib/server/password";

/** Is this username valid and free? Used by the sign-up and settings forms as you type. */
export const GET = handler(async (req: Request) => {
  await rateLimit(`uname:${clientIp(req)}`, 120, 600);
  const u = (new URL(req.url).searchParams.get("u") ?? "").trim().toLowerCase();
  if (!validUsername(u)) return Response.json({ valid: false, available: false, reason: "3–20 characters: lowercase letters, numbers or _." });
  if (isReserved(u)) return Response.json({ valid: true, available: false, reason: "That username is reserved." });
  const db = await getDb();
  const taken = await db.collection("users").findOne({ username: u }, { projection: { _id: 1 } });
  return Response.json({ valid: true, available: !taken, reason: taken ? "That username is taken." : "" }, { headers: { "Cache-Control": "no-store" } });
});
