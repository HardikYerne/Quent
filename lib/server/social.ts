import "server-only";
import type { Db } from "mongodb";
import { randomToken } from "./auth";
import type { Audience, FollowDoc, NotificationDoc, UserDoc } from "./types";

/** How the viewer relates to another user, computed once and used for every permission check. */
export type Relation = {
  self: boolean;
  following: "none" | "pending" | "accepted"; // viewer → them
  followedBy: "none" | "pending" | "accepted"; // them → viewer
  blocked: boolean; // viewer blocked them
  blockedBy: boolean; // they blocked viewer
};

export async function relation(db: Db, viewer: string, other: string): Promise<Relation> {
  if (viewer === other) return { self: true, following: "none", followedBy: "none", blocked: false, blockedBy: false };
  const [out, inc, blocks] = await Promise.all([
    db.collection<FollowDoc>("follows").findOne({ from: viewer, to: other }),
    db.collection<FollowDoc>("follows").findOne({ from: other, to: viewer }),
    db
      .collection("blocks")
      .find({ $or: [{ blocker: viewer, blocked: other }, { blocker: other, blocked: viewer }] })
      .toArray(),
  ]);
  return {
    self: false,
    following: out?.status ?? "none",
    followedBy: inc?.status ?? "none",
    blocked: blocks.some((b) => b.blocker === viewer),
    blockedBy: blocks.some((b) => b.blocker === other),
  };
}

export function canSee(audience: Audience, rel: Relation): boolean {
  if (rel.self) return true;
  if (rel.blocked || rel.blockedBy) return false;
  if (audience === "everyone") return true;
  if (audience === "followers") return rel.following === "accepted";
  return false;
}

export function canViewProfile(user: UserDoc, rel: Relation): boolean {
  if (rel.self) return true;
  if (rel.blockedBy) return false;
  return user.privacy.profile === "public" || rel.following === "accepted";
}

export function canSendNote(recipient: UserDoc, rel: Relation): boolean {
  if (rel.self || rel.blocked || rel.blockedBy) return false;
  if (recipient.privacy.notes === "everyone") return true;
  if (recipient.privacy.notes === "followers") return rel.following === "accepted" || rel.followedBy === "accepted";
  return false;
}

/** Ids of users the viewer has blocked or is blocked by — hidden from each other everywhere. */
export async function hiddenIds(db: Db, viewer: string): Promise<string[]> {
  const rows = await db
    .collection("blocks")
    .find({ $or: [{ blocker: viewer }, { blocked: viewer }] })
    .toArray();
  return rows.map((r) => (r.blocker === viewer ? r.blocked : r.blocker));
}

export async function notify(db: Db, to: string, from: string, type: NotificationDoc["type"]) {
  if (to === from) return;
  // collapse repeats (e.g. many notes in a row) into the newest unread one
  await db.collection<NotificationDoc>("notifications").deleteMany({ to, from, type, read: false });
  await db.collection<NotificationDoc>("notifications").insertOne({ _id: randomToken(12), to, from, type, read: false, createdAt: new Date() });
}

export const pairId = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
