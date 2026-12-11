import "server-only";
import type { Db } from "mongodb";
import { HttpError, publicView, randomToken } from "./auth";
import { id as cleanId } from "./sanitize";
import { canSendNote, hiddenIds, relation } from "./social";
import type { ChatMember, ChatRole, ConversationDoc, MessageDoc, UserDoc } from "./types";

/**
 * Chat: direct and group conversations between people who are connected.
 *
 * Read/delivered receipts are not stored per message: each member keeps `lastRead` and
 * `lastDelivered` timestamps, and a message is read by everyone whose lastRead >= its time.
 */

export const MAX_GROUP_MEMBERS = 64;
/** A user counts as online if their app checked in this recently. */
export const ONLINE_MS = 60_000;
/** A "typing…" signal fades after this long without another keypress. */
export const TYPING_MS = 6_000;

export const convs = (db: Db) => db.collection<ConversationDoc>("conversations");
export const msgs = (db: Db) => db.collection<MessageDoc>("messages");

/** Load a conversation the user belongs to, or 404 (never reveal chats you're not in). */
export async function loadConversation(db: Db, userId: string, rawId: unknown) {
  const id = cleanId(rawId);
  const conv = id ? await convs(db).findOne({ _id: id, memberIds: userId }) : null;
  if (!conv) throw new HttpError(404, "Conversation not found");
  const me = conv.members.find((m) => m.id === userId)!;
  return { conv, me };
}

export const isAdmin = (m: ChatMember) => m.role === "owner" || m.role === "admin";

/**
 * May `actor` start a chat with / add `target`? Uses the same rules as notes:
 * no blocks either way, and the target's "who can message me" setting.
 */
export async function canReach(db: Db, actor: string, target: UserDoc) {
  const rel = await relation(db, actor, target._id);
  return { rel, ok: canSendNote(target, rel) };
}

export function previewOf(m: Pick<MessageDoc, "kind" | "text" | "code" | "file" | "deleted" | "meeting" | "enc" | "room">): string {
  if (m.deleted) return "Message deleted";
  if (m.enc) return "🔒 Encrypted message";
  switch (m.kind) {
    case "code":
      return `Code · ${m.code?.lang ?? ""}`;
    case "image":
      return "Photo";
    case "file":
      return `File · ${m.file?.name ?? ""}`;
    case "meeting":
      return `📹 ${m.meeting?.title ?? "Meeting"}`;
    case "room":
      return `💻 Code room · ${m.room?.title ?? ""}`;
    default:
      return m.text.replace(/\s+/g, " ").slice(0, 140);
  }
}

/** What the browser gets for one message. Attachments go through a permission-checked route. */
export function messageView(m: MessageDoc, viewer: string) {
  return {
    id: m._id,
    from: m.from,
    mine: m.from === viewer,
    kind: m.kind,
    text: m.deleted ? "" : m.text,
    code: m.deleted ? undefined : m.code,
    file: m.file && !m.deleted ? { name: m.file.name, size: m.file.size, type: m.file.type, url: `/api/chat/file/${m._id}` } : undefined,
    replyTo: m.deleted ? undefined : m.replyTo,
    meeting: m.deleted ? undefined : m.meeting,
    room: m.deleted ? undefined : m.room,
    enc: m.deleted ? undefined : m.enc,
    edited: Boolean(m.editedAt),
    deleted: Boolean(m.deleted),
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

export type PersonLite = ReturnType<typeof publicView> & { online: boolean; lastSeenAt?: Date };

/** Public cards (plus presence) for conversation members. */
export async function memberCards(db: Db, ids: string[]): Promise<Map<string, PersonLite>> {
  const users = await db
    .collection<UserDoc>("users")
    .find({ _id: { $in: ids } }, { projection: { email: 0 } })
    .toArray();
  const now = Date.now();
  return new Map(
    users.map((u) => [
      u._id,
      { ...publicView(u), online: Boolean(u.lastSeenAt && now - u.lastSeenAt.getTime() < ONLINE_MS), lastSeenAt: u.lastSeenAt },
    ]),
  );
}

/** Conversation summary for the inbox and the thread header. */
export function conversationView(c: ConversationDoc, viewer: string, people: Map<string, PersonLite>, hidden: Set<string>) {
  const me = c.members.find((m) => m.id === viewer);
  const others = c.memberIds.filter((id) => id !== viewer);
  const other = c.type === "dm" ? people.get(others[0]) : undefined;
  const now = Date.now();
  const typing = Object.entries(c.typing ?? {})
    .filter(([uid, at]) => uid !== viewer && !hidden.has(uid) && now - new Date(at).getTime() < TYPING_MS)
    .map(([uid]) => uid);
  return {
    id: c._id,
    type: c.type,
    community: c.community ?? null,
    readOnly: Boolean(c.readOnly),
    e2ee: Boolean(c.e2ee),
    name: c.type === "dm" ? (other?.name ?? "Deleted user") : c.name,
    description: c.description,
    other: other ?? null,
    members: c.members
      .filter((m) => people.has(m.id))
      .map((m) => ({
        user: people.get(m.id)!,
        role: m.role,
        lastRead: m.lastRead,
        lastDelivered: m.lastDelivered,
        hidden: hidden.has(m.id),
      })),
    myRole: me?.role ?? "member",
    muted: Boolean(me?.muted),
    unread: me?.unread ?? 0,
    last: c.last && !hidden.has(c.last.from) ? c.last : undefined,
    typing,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

/** Insert a message and update the conversation (last message, unread counts, sender's read mark). */
export async function postMessage(db: Db, conv: ConversationDoc, from: string, m: Omit<MessageDoc, "_id" | "conv" | "from" | "createdAt" | "updatedAt">) {
  const now = new Date();
  const doc: MessageDoc = { _id: randomToken(12), conv: conv._id, from, createdAt: now, updatedAt: now, ...m };
  await msgs(db).insertOne(doc);
  const system = m.kind === "system";
  await convs(db).updateOne(
    { _id: conv._id },
    {
      $set: {
        updatedAt: now,
        last: { id: doc._id, from, preview: previewOf(doc), createdAt: now, system },
        ...(system ? {} : { "members.$[me].lastRead": now, "members.$[me].lastDelivered": now }),
      },
      $unset: { [`typing.${from}`]: "" },
      ...(system ? {} : { $inc: { "members.$[other].unread": 1 } }),
    },
    system ? {} : { arrayFilters: [{ "me.id": from }, { "other.id": { $ne: from } }] },
  );
  return doc;
}

export async function systemMessage(db: Db, conv: ConversationDoc, actor: string, text: string) {
  return postMessage(db, conv, actor, { kind: "system", text });
}

/** Mark the conversation read (and so delivered) for a member. */
export async function markRead(db: Db, convId: string, userId: string) {
  const now = new Date();
  await convs(db).updateOne(
    { _id: convId, members: { $elemMatch: { id: userId, $or: [{ unread: { $gt: 0 } }, { lastRead: { $lt: new Date(now.getTime() - 5000) } }] } } },
    { $set: { "members.$.lastRead": now, "members.$.lastDelivered": now, "members.$.unread": 0 } },
  );
}

/** Everything waiting for this user has now reached their app. */
export async function markDelivered(db: Db, userId: string) {
  await convs(db).updateMany(
    { members: { $elemMatch: { id: userId, unread: { $gt: 0 } } } },
    { $set: { "members.$[me].lastDelivered": new Date() } },
    { arrayFilters: [{ "me.id": userId }] },
  );
}

/** Presence heartbeat, written at most every 30s per user. */
export async function touchPresence(db: Db, userId: string) {
  const now = new Date();
  await db
    .collection<UserDoc>("users")
    .updateOne({ _id: userId, $or: [{ lastSeenAt: { $exists: false } }, { lastSeenAt: { $lt: new Date(now.getTime() - 30_000) } }] }, { $set: { lastSeenAt: now } });
}

export function newMember(id: string, role: ChatRole, now = new Date()): ChatMember {
  return { id, role, joinedAt: now, lastRead: now, lastDelivered: now, unread: 0 };
}

export { hiddenIds };
