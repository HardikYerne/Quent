import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { bool, readJson, str } from "@/lib/server/sanitize";
import type { UserDoc } from "@/lib/server/types";
import { isKnownTech } from "@/lib/technologies";

const MAX_FAVORITES = 100;

/** Star or unstar one technology: { slug, on }. Returns the updated list. */
export const PUT = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`fav:${user._id}`, 120, 60);
  const body = await readJson(req, 1000);
  const slug = str(body.slug, 120).trim();
  const on = bool(body.on);
  if (!isKnownTech(slug)) throw new HttpError(400, "Unknown technology.");

  const users = db.collection<UserDoc>("users");
  if (on) {
    const current = user.favorites ?? [];
    if (!current.includes(slug) && current.length >= MAX_FAVORITES) {
      throw new HttpError(400, `You can star up to ${MAX_FAVORITES} technologies.`);
    }
    // newest first; $pull + $push keeps it unique without a race-prone read-modify-write
    await users.updateOne({ _id: user._id }, { $pull: { favorites: slug } });
    await users.updateOne({ _id: user._id }, { $push: { favorites: { $each: [slug], $position: 0 } } });
  } else {
    await users.updateOne({ _id: user._id }, { $pull: { favorites: slug } });
  }

  const fresh = await users.findOne({ _id: user._id }, { projection: { favorites: 1 } });
  return Response.json({ favorites: (fresh?.favorites ?? []).filter(isKnownTech) });
});
