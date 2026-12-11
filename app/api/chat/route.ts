import { handler, HttpError, randomToken, rateLimit, requireUser } from "@/lib/server/auth";
import {
  canReach,
  conversationView,
  convs,
  hiddenIds,
  MAX_GROUP_MEMBERS,
  markDelivered,
  memberCards,
  newMember,
  systemMessage,
  touchPresence,
} from "@/lib/server/chat";
import { findById, findByUsername } from "@/lib/server/people";
import { arr, id as cleanId, readJson, str } from "@/lib/server/sanitize";
import { pairId } from "@/lib/server/social";
import type { ConversationDoc } from "@/lib/server/types";

/** Your conversations, newest activity first. Loading the inbox also marks new messages delivered. */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  await Promise.all([markDelivered(db, user._id), touchPresence(db, user._id)]);
  const hidden = new Set(await hiddenIds(db, user._id));
  const rows = await convs(db)
    .find({ memberIds: user._id, type: { $ne: "channel" } })
    .sort({ updatedAt: -1 })
    .limit(200)
    .toArray();
  // Direct chats with someone you blocked (or who blocked you) disappear; empty DMs only show to their creator.
  const visible = rows.filter((c) => {
    if (c.type !== "dm") return true;
    const other = c.memberIds.find((m) => m !== user._id);
    if (!other || hidden.has(other)) return false;
    return Boolean(c.last) || c.createdBy === user._id;
  });
  const people = await memberCards(db, [...new Set(visible.flatMap((c) => c.memberIds))]);
  return Response.json(
    { conversations: visible.map((c) => conversationView(c, user._id, people, hidden)), now: new Date() },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/**
 * Start a chat.
 *  { type: "dm", userId | username }            → opens (or creates) the direct chat with that person
 *  { type: "group", name, description, userIds } → new group; everyone added must be reachable by you
 */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 20_000);
  const now = new Date();

  if (body.type === "group") {
    await rateLimit(`chat-group:${user._id}`, 30, 3600);
    const name = str(body.name, 80).trim();
    if (!name) throw new HttpError(400, "Give the group a name.");
    const ids = [...new Set(arr(body.userIds, MAX_GROUP_MEMBERS, (v) => cleanId(v) || null))].filter((i) => i !== user._id);
    if (!ids.length) throw new HttpError(400, "Add at least one person.");
    for (const uid of ids) {
      const target = await findById(db, uid);
      if (!target) throw new HttpError(400, "Someone you picked no longer exists.");
      const { ok } = await canReach(db, user._id, target);
      if (!ok) throw new HttpError(403, `You can't add ${target.name} — they only accept messages from people they're connected with.`);
    }
    const conv: ConversationDoc = {
      _id: randomToken(12),
      type: "group",
      name,
      description: str(body.description, 300).trim(),
      memberIds: [user._id, ...ids],
      members: [newMember(user._id, "owner", now), ...ids.map((i) => newMember(i, "member", now))],
      createdBy: user._id,
      createdAt: now,
      updatedAt: now,
    };
    await convs(db).insertOne(conv);
    await systemMessage(db, conv, user._id, `${user.name} created the group “${name}”`);
    return Response.json({ id: conv._id });
  }

  // Direct chat
  await rateLimit(`chat-dm:${user._id}`, 200, 3600);
  const target = body.username ? await findByUsername(db, str(body.username, 40)) : await findById(db, str(body.userId, 64));
  if (!target || target._id === user._id) throw new HttpError(404, "User not found");
  // Secret chats are separate conversations from the regular one, end-to-end encrypted
  const secret = body.secret === true;
  if (secret && !user.e2eeKey) throw new HttpError(400, "Set up encryption on this device first.");
  const key = secret ? `e2ee:${pairId(user._id, target._id)}` : pairId(user._id, target._id);
  const existing = await convs(db).findOne({ key });
  if (existing) {
    const { rel } = await canReach(db, user._id, target);
    if (rel.blockedBy) throw new HttpError(404, "User not found");
    return Response.json({ id: existing._id });
  }
  const { rel, ok } = await canReach(db, user._id, target);
  if (rel.blockedBy) throw new HttpError(404, "User not found");
  if (!ok) {
    throw new HttpError(
      403,
      target.privacy.notes === "nobody" ? `${target.name} isn't accepting messages.` : `Connect with ${target.name} before messaging them.`,
    );
  }
  const conv: ConversationDoc = {
    _id: randomToken(12),
    type: "dm",
    key,
    ...(secret ? { e2ee: true } : {}),
    name: "",
    description: "",
    memberIds: [user._id, target._id],
    members: [newMember(user._id, "member", now), newMember(target._id, "member", now)],
    createdBy: user._id,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await convs(db).insertOne(conv);
  } catch {
    // created at the same moment by the other person
    const again = await convs(db).findOne({ key });
    if (again) return Response.json({ id: again._id });
    throw new HttpError(500, "Couldn't start the chat.");
  }
  return Response.json({ id: conv._id });
});
