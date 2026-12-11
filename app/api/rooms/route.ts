import { handler, HttpError, randomToken, rateLimit, requireUser } from "@/lib/server/auth";
import { convs, isAdmin, loadConversation, postMessage } from "@/lib/server/chat";
import { cmembers } from "@/lib/server/communities";
import { listView, rooms, starterSnapshot, TEMPLATE_KEYS } from "@/lib/server/rooms";
import { id as cleanId, oneOf, readJson, str } from "@/lib/server/sanitize";
import type { RoomDoc } from "@/lib/server/types";

/** Code rooms you can open. ?conv= or ?community= narrow it to one chat or community. */
export const GET = handler(async (req: Request) => {
  const { user, db } = await requireUser();
  const sp = new URL(req.url).searchParams;
  const [myConvs, myCommunities] = await Promise.all([
    convs(db).find({ memberIds: user._id }, { projection: { _id: 1 } }).toArray(),
    cmembers(db).find({ user: user._id }, { projection: { community: 1 } }).toArray(),
  ]);
  const filter: Record<string, unknown> = {
    $or: [{ owner: user._id }, { conv: { $in: myConvs.map((c) => c._id) } }, { community: { $in: myCommunities.map((m) => m.community) } }],
  };
  if (sp.get("conv")) filter.conv = cleanId(sp.get("conv"));
  if (sp.get("community")) filter.community = cleanId(sp.get("community"));
  const rows = await rooms(db)
    .find(filter as never, { projection: { snapshot: 0 } })
    .sort({ updatedAt: -1 })
    .limit(60)
    .toArray();
  return Response.json({ rooms: rows.map(listView) }, { headers: { "Cache-Control": "no-store" } });
});

/**
 * Create a room: { title, tech, conv?, community? }. Shared into a chat, it posts a card there so
 * everyone in the chat can open it; in a community, every member can.
 */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`room:${user._id}`, 40, 3600);
  const body = await readJson(req, 5000);
  const tech = oneOf(body.tech, TEMPLATE_KEYS, "web");
  const now = new Date();
  const r: RoomDoc = {
    _id: randomToken(12),
    title: str(body.title, 80).trim() || "Untitled project",
    tech,
    owner: user._id,
    snapshot: starterSnapshot(tech),
    snapshotSeq: 0,
    seq: 0,
    createdAt: now,
    updatedAt: now,
  };
  let conv = null;
  if (body.conv) {
    const loaded = await loadConversation(db, user._id, body.conv);
    if (loaded.conv.readOnly && !isAdmin(loaded.me)) throw new HttpError(403, "Only moderators can post in this channel.");
    if (loaded.conv.e2ee) throw new HttpError(400, "Code rooms can't be shared into secret chats.");
    conv = loaded.conv;
    r.conv = conv._id;
    if (conv.community) r.community = conv.community;
  } else if (body.community) {
    const community = cleanId(body.community);
    if (!community || !(await cmembers(db).findOne({ community, user: user._id }))) throw new HttpError(403, "Join the community first.");
    r.community = community;
  }
  await rooms(db).insertOne(r);
  if (conv) await postMessage(db, conv, user._id, { kind: "room", text: "", room: { id: r._id, title: r.title, tech } });
  return Response.json({ id: r._id });
});
