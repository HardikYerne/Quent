import "server-only";
import type { Db } from "mongodb";
import { publicView } from "./auth";
import type { FollowDoc, UserDoc } from "./types";

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function findByUsername(db: Db, username: string) {
  const u = username.toLowerCase();
  if (!/^[a-z0-9_]{1,30}$/.test(u)) return null;
  return db.collection<UserDoc>("users").findOne({ username: u, banned: { $ne: true } });
}

export async function findById(db: Db, id: string) {
  if (typeof id !== "string" || id.length > 64) return null;
  return db.collection<UserDoc>("users").findOne({ _id: id, banned: { $ne: true } });
}

/** Public cards for a list of user ids, with the viewer's follow status for each. */
export async function cards(db: Db, viewer: string, ids: string[]) {
  if (!ids.length) return [];
  const [users, follows] = await Promise.all([
    db.collection<UserDoc>("users").find({ _id: { $in: ids }, banned: { $ne: true } }).toArray(),
    db.collection<FollowDoc>("follows").find({ $or: [{ from: viewer, to: { $in: ids } }, { to: viewer, from: { $in: ids } }] }).toArray(),
  ]);
  const byId = new Map(users.map((u) => [u._id, u]));
  return ids
    .map((id) => byId.get(id))
    .filter((u): u is UserDoc => Boolean(u))
    .map((u) => ({
      ...publicView(u),
      following: follows.find((f) => f.from === viewer && f.to === u._id)?.status ?? "none",
      followedBy: follows.find((f) => f.to === viewer && f.from === u._id)?.status ?? "none",
    }));
}
