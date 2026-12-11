import "server-only";
import type { Db } from "mongodb";
import { HttpError, randomToken } from "./auth";
import { convs, newMember } from "./chat";
import type { ChatRole, CommunityDoc, CommunityMemberDoc, CommunityRole, ConversationDoc } from "./types";

/**
 * Communities: public or invite-only spaces with channels, roles and shared projects.
 *
 *   owner     everything, incl. deleting the community and choosing admins
 *   admin     edit community, manage channels and invites, make moderators, remove members
 *   moderator post in announcement channels, delete messages, remove members
 *   member    read and post in channels
 *
 * Every channel is a chat conversation (type "channel") whose members mirror the community's,
 * so channels get messages, files, receipts and typing from the chat system for free.
 */

export const communities = (db: Db) => db.collection<CommunityDoc>("communities");
export const cmembers = (db: Db) => db.collection<CommunityMemberDoc>("community_members");

const RANK: Record<CommunityRole, number> = { owner: 3, admin: 2, moderator: 1, member: 0 };
export const atLeast = (role: CommunityRole | undefined, min: CommunityRole) => role !== undefined && RANK[role] >= RANK[min];
/** May `actor` change or remove someone with role `target`? Only people strictly below you. */
export const outranks = (actor: CommunityRole, target: CommunityRole) => RANK[actor] > RANK[target];
/** Community role → role inside its channel conversations (admins there can delete messages). */
const chatRole = (r: CommunityRole): ChatRole => (r === "member" ? "member" : "admin");

export function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 40) || "community"
  );
}

export async function uniqueSlug(db: Db, name: string) {
  const base = slugify(name);
  for (let i = 0; i < 20; i++) {
    const s = i === 0 ? base : `${base}-${Math.floor(Math.random() * 9000 + 1000)}`;
    if (!(await communities(db).findOne({ slug: s }, { projection: { _id: 1 } }))) return s;
  }
  return `${base}-${randomToken(4).toLowerCase()}`;
}

/** Load by slug plus the viewer's membership (null when not a member). */
export async function loadCommunity(db: Db, userId: string, slug: string) {
  const c = typeof slug === "string" && /^[a-z0-9-]{1,60}$/.test(slug) ? await communities(db).findOne({ slug }) : null;
  if (!c) throw new HttpError(404, "Community not found");
  const member = await cmembers(db).findOne({ community: c._id, user: userId });
  return { c, member };
}

export function requireRole(member: CommunityMemberDoc | null, min: CommunityRole, what = "do that") {
  if (!member) throw new HttpError(403, "Join the community first.");
  if (!atLeast(member.role, min)) throw new HttpError(403, `You need to be ${min === "moderator" ? "a moderator" : `an ${min}`} to ${what}.`);
}

export async function createChannel(db: Db, c: CommunityDoc, createdBy: string, name: string, topic: string, readOnly: boolean) {
  const members = await cmembers(db).find({ community: c._id }).toArray();
  const now = new Date();
  const conv: ConversationDoc = {
    _id: randomToken(12),
    type: "channel",
    community: c._id,
    readOnly,
    name: name
      .toLowerCase()
      .replace(/[^\w-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "channel",
    description: topic,
    memberIds: members.map((m) => m.user),
    members: members.map((m) => ({ ...newMember(m.user, chatRole(m.role), now), muted: false })),
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
  await convs(db).insertOne(conv);
  return conv;
}

/** Add a user to the community and to all its channels. */
export async function addMember(db: Db, c: CommunityDoc, userId: string, role: CommunityRole) {
  const now = new Date();
  try {
    await cmembers(db).insertOne({ _id: randomToken(12), community: c._id, user: userId, role, joinedAt: now });
  } catch {
    return false; // already a member
  }
  await communities(db).updateOne({ _id: c._id }, { $inc: { memberCount: 1 }, $set: { updatedAt: now } });
  await convs(db).updateMany(
    { community: c._id, memberIds: { $ne: userId } },
    { $push: { members: newMember(userId, chatRole(role), now), memberIds: userId } },
  );
  return true;
}

export async function removeMember(db: Db, c: CommunityDoc, userId: string) {
  const r = await cmembers(db).deleteOne({ community: c._id, user: userId });
  if (!r.deletedCount) return;
  await communities(db).updateOne({ _id: c._id }, { $inc: { memberCount: -1 }, $set: { updatedAt: new Date() } });
  await convs(db).updateMany({ community: c._id }, { $pull: { members: { id: userId }, memberIds: userId } });
}

export async function setRole(db: Db, c: CommunityDoc, userId: string, role: CommunityRole) {
  await cmembers(db).updateOne({ community: c._id, user: userId }, { $set: { role } });
  await convs(db).updateMany({ community: c._id, "members.id": userId }, { $set: { "members.$.role": chatRole(role) } });
}

export function communityView(c: CommunityDoc) {
  return {
    id: c._id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    visibility: c.visibility,
    tech: c.tech ?? null,
    memberCount: c.memberCount,
    createdAt: c.createdAt,
  };
}
