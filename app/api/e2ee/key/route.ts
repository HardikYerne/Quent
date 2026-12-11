import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { canReach } from "@/lib/server/chat";
import { findById } from "@/lib/server/people";
import { id as cleanId, readJson, str } from "@/lib/server/sanitize";
import type { UserDoc } from "@/lib/server/types";

/**
 * Public-key directory for secret chats. Each browser keeps its private key to itself (it can't
 * even be exported); only the public half is published here.
 *
 * GET ?user=<id>  → that person's public key (if you could message them), or yours without ?user.
 * PUT { pub }     → publish this device's public key (base64, raw uncompressed P-256 point).
 */
export const GET = handler(async (req: Request) => {
  const { user, db } = await requireUser();
  const other = cleanId(new URL(req.url).searchParams.get("user"));
  if (!other || other === user._id) return Response.json({ pub: user.e2eeKey?.pub ?? null, createdAt: user.e2eeKey?.createdAt ?? null });
  const target = await findById(db, other);
  if (!target) throw new HttpError(404, "User not found");
  const { rel } = await canReach(db, user._id, target);
  if (rel.blockedBy) throw new HttpError(404, "User not found");
  return Response.json({ pub: target.e2eeKey?.pub ?? null, createdAt: target.e2eeKey?.createdAt ?? null }, { headers: { "Cache-Control": "no-store" } });
});

export const PUT = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`e2ee-key:${user._id}`, 10, 3600);
  const pub = str((await readJson(req, 2000)).pub, 100);
  // 65 bytes (0x04 || X || Y) → 88 base64 characters starting with "B"
  if (pub.length !== 88 || !/^B[A-Za-z0-9+/]{86}=$/.test(pub)) throw new HttpError(400, "That isn't a valid public key.");
  if (pub !== user.e2eeKey?.pub) await db.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: { e2eeKey: { pub, createdAt: new Date() } } });
  return Response.json({ ok: true });
});
