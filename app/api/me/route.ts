import { cookies } from "next/headers";
import { getUser, handler, SESSION_COOKIE, HttpError, requireUser, selfView, validUsername } from "@/lib/server/auth";
import { deleteUserData } from "@/lib/server/account";
import { removeBlobs } from "@/lib/server/blob";
import { isReserved } from "@/lib/server/password";
import { bool, imageUrl, oneOf, readJson, str } from "@/lib/server/sanitize";
import type { Privacy, UserDoc } from "@/lib/server/types";

/** The signed-in user (or { user: null }). */
export const GET = handler(async () => {
  const user = await getUser();
  // A cookie for a session that no longer exists (expired, signed out elsewhere, another database) must go:
  // the page gate only checks that the cookie is there, so it would bounce between / and /login forever.
  if (!user) {
    const jar = await cookies();
    if (jar.has(SESSION_COOKIE)) jar.delete({ name: SESSION_COOKIE, path: "/" });
  }
  return Response.json({ user: user ? selfView(user) : null }, { headers: { "Cache-Control": "no-store" } });
});

/** Update your profile and privacy settings. */
export const PATCH = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 10_000);
  const set: Partial<UserDoc> = {};

  if ("name" in body) set.name = str(body.name, 60).trim() || user.name;
  if ("bio" in body) set.bio = str(body.bio, 280);
  if ("image" in body) set.image = imageUrl(body.image);
  if ("username" in body) {
    const u = str(body.username, 30).trim().toLowerCase();
    if (!validUsername(u)) throw new HttpError(400, "Username: 3–20 characters, letters, numbers or _.");
    if (u !== user.username && isReserved(u)) throw new HttpError(400, "That username is reserved.");
    if (u !== user.username && (await db.collection("users").findOne({ username: u }, { projection: { _id: 1 } }))) {
      throw new HttpError(409, "That username is taken.");
    }
    set.username = u;
  }
  if (body.privacy && typeof body.privacy === "object") {
    const p = body.privacy as Record<string, unknown>;
    const aud = ["everyone", "followers", "me"] as const;
    const privacy: Privacy = {
      profile: oneOf(p.profile, ["public", "private"] as const, user.privacy.profile),
      projects: oneOf(p.projects, aud, user.privacy.projects),
      activity: oneOf(p.activity, aud, user.privacy.activity),
      notes: oneOf(p.notes, ["everyone", "followers", "nobody"] as const, user.privacy.notes),
      searchable: "searchable" in p ? bool(p.searchable) : user.privacy.searchable,
    };
    set.privacy = privacy;
  }
  if (set.image !== undefined && set.image !== user.image) await removeBlobs(db, user._id, [user.image]);
  await db.collection<UserDoc>("users").updateOne({ _id: user._id }, { $set: set });
  return Response.json({ user: selfView({ ...user, ...set }) });
});

/** Delete your account and everything you stored. */
export const DELETE = handler(async (req: Request) => {
  const { user } = await requireUser(req);
  const body = await readJson(req, 1000);
  if (str(body.confirm, 40) !== user.username) throw new HttpError(400, "Type your username to confirm.");
  await deleteUserData(user._id);
  return Response.json({ ok: true });
});
