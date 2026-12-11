import "server-only";
import { getDb } from "./db";
import { removeBlobs } from "./blob";

/** Delete a user and everything they stored (data, uploads, follows, notes, sessions). */
export async function deleteUserData(userId: string) {
  const db = await getDb();
  const uploads = await db.collection("uploads").find({ owner: userId }).toArray();
  await removeBlobs(db, userId, uploads.map((u) => u.url));
  await Promise.all([
    ...["entries", "workflows", "roadmaps", "contributions", "uploads"].map((c) => db.collection(c).deleteMany({ owner: userId })),
    db.collection("sessions").deleteMany({ userId }),
    db.collection("follows").deleteMany({ $or: [{ from: userId }, { to: userId }] }),
    db.collection("blocks").deleteMany({ $or: [{ blocker: userId }, { blocked: userId }] }),
    db.collection("notes").deleteMany({ $or: [{ from: userId }, { to: userId }] }),
    db.collection("notifications").deleteMany({ $or: [{ from: userId }, { to: userId }] }),
  ]);
  // Chat: their direct chats go entirely; in groups they leave and their messages are removed.
  const dms = await db.collection("conversations").find({ type: "dm", memberIds: userId }, { projection: { _id: 1 } }).toArray();
  await Promise.all([
    db.collection("messages").deleteMany({ $or: [{ from: userId }, { conv: { $in: dms.map((d) => d._id) } }] }),
    db.collection("conversations").deleteMany({ type: "dm", memberIds: userId }),
    db.collection("conversations").updateMany({ memberIds: userId }, { $pull: { members: { id: userId }, memberIds: userId } as never }),
  ]);
  await db.collection("conversations").deleteMany({ type: "group", memberIds: { $size: 0 } });

  // Communities: owned ones pass to the highest-ranked remaining member, or go if nobody is left.
  const RANK = ["owner", "admin", "moderator", "member"];
  for (const c of await db.collection("communities").find({ ownerId: userId }).toArray()) {
    const heirs = await db.collection("community_members").find({ community: c._id, user: { $ne: userId } }).toArray();
    heirs.sort((x, y) => RANK.indexOf(x.role) - RANK.indexOf(y.role) || +x.joinedAt - +y.joinedAt);
    if (heirs[0]) {
      await db.collection("communities").updateOne({ _id: c._id }, { $set: { ownerId: heirs[0].user } });
      await db.collection("community_members").updateOne({ _id: heirs[0]._id }, { $set: { role: "owner" } });
    } else {
      const channels = await db.collection("conversations").find({ community: c._id }, { projection: { _id: 1 } }).toArray();
      await Promise.all([
        db.collection("messages").deleteMany({ conv: { $in: channels.map((x) => x._id) } }),
        db.collection("conversations").deleteMany({ community: c._id }),
        db.collection("invites").deleteMany({ community: c._id }),
        db.collection("communities").deleteOne({ _id: c._id }),
      ]);
    }
  }
  const memberships = await db.collection("community_members").find({ user: userId }).toArray();
  await Promise.all([
    db.collection("community_members").deleteMany({ user: userId }),
    ...memberships.map((m) => db.collection("communities").updateOne({ _id: m.community }, { $inc: { memberCount: -1 } })),
  ]);

  // Meetings they host, code rooms they own, and their assistant history.
  const rooms = await db.collection("rooms").find({ owner: userId }, { projection: { _id: 1 } }).toArray();
  const roomIds = rooms.map((r) => r._id);
  await Promise.all([
    db.collection("meetings").deleteMany({ host: userId }),
    db.collection("meetings").updateMany({ $or: [{ "participants.id": userId }, { invitees: userId }] }, { $pull: { participants: { id: userId }, invitees: userId } as never }),
    db.collection("signals").deleteMany({ $or: [{ from: userId }, { to: userId }] }),
    db.collection("rooms").deleteMany({ owner: userId }),
    db.collection("room_updates").deleteMany({ room: { $in: roomIds } }),
    db.collection("room_presence").deleteMany({ $or: [{ room: { $in: roomIds } }, { user: userId }] }),
    db.collection("agent_threads").deleteMany({ owner: userId }),
    db.collection("agent_actions").deleteMany({ owner: userId }),
    db.collection("meeting_plans").deleteMany({ owner: userId }),
    db.collection("credentials").deleteOne({ _id: userId as never }),
    db.collection("password_resets").deleteOne({ _id: userId as never }),
  ]);
  await db.collection("users").deleteOne({ _id: userId as never });
}
