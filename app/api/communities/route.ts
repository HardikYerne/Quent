import { handler, HttpError, randomToken, rateLimit, requireUser } from "@/lib/server/auth";
import { addMember, cmembers, communities, communityView, createChannel, uniqueSlug } from "@/lib/server/communities";
import { escapeRegex } from "@/lib/server/people";
import { oneOf, readJson, str } from "@/lib/server/sanitize";
import type { CommunityDoc } from "@/lib/server/types";
import { isKnownTech } from "@/lib/technologies";

/** Your communities, plus public ones to discover (?q= searches by name, description or technology). */
export const GET = handler(async (req: Request) => {
  const { user, db } = await requireUser();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  const mine = await cmembers(db).find({ user: user._id }).toArray();
  const roles = new Map(mine.map((m) => [m.community, m.role]));
  const [joined, discover] = await Promise.all([
    communities(db)
      .find({ _id: { $in: [...roles.keys()] } })
      .sort({ updatedAt: -1 })
      .toArray(),
    communities(db)
      .find({
        visibility: "public",
        _id: { $nin: [...roles.keys()] },
        ...(q ? { $or: [{ name: new RegExp(escapeRegex(q), "i") }, { description: new RegExp(escapeRegex(q), "i") }, { tech: q.toLowerCase() }] } : {}),
      })
      .sort({ memberCount: -1, createdAt: -1 })
      .limit(60)
      .toArray(),
  ]);
  return Response.json({
    mine: joined.map((c) => ({ ...communityView(c), role: roles.get(c._id) })),
    discover: discover.map(communityView),
  });
});

/** Create a community with #general and #announcements; you become its owner. */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`community:${user._id}`, 10, 3600);
  const body = await readJson(req, 5000);
  const name = str(body.name, 60).trim();
  if (name.length < 3) throw new HttpError(400, "Give the community a name (3+ characters).");
  const tech = str(body.tech, 80).trim();
  const now = new Date();
  const c: CommunityDoc = {
    _id: randomToken(12),
    slug: await uniqueSlug(db, name),
    name,
    description: str(body.description, 500).trim(),
    visibility: oneOf(body.visibility, ["public", "private"] as const, "public"),
    tech: tech && isKnownTech(tech) ? tech : undefined,
    ownerId: user._id,
    memberCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  await communities(db).insertOne(c);
  await addMember(db, c, user._id, "owner");
  await createChannel(db, c, user._id, "general", "Talk about anything", false);
  await createChannel(db, c, user._id, "announcements", "Updates from the team", true);
  return Response.json({ slug: c.slug });
});
