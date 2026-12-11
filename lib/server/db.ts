import "server-only";
import { MongoClient, type Db } from "mongodb";

/**
 * One MongoClient per server process (cached on globalThis so dev hot-reloads don't open new pools).
 * Indexes are created once per process; createIndex is idempotent.
 */

type Cache = { client?: MongoClient; db?: Promise<Db> };
const g = globalThis as unknown as { __quantMongo?: Cache };
const cache: Cache = (g.__quantMongo ??= {});

export class ConfigError extends Error {}

export function getDb(): Promise<Db> {
  if (cache.db) return cache.db;
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes("<db_password>")) {
    throw new ConfigError("MONGODB_URI is not set. Add your MongoDB password to .env.local.");
  }
  cache.client = new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 });
  cache.db = cache.client
    .connect()
    .then(async (client) => {
      const db = client.db(process.env.MONGODB_DB || "quant");
      await ensureIndexes(db);
      return db;
    })
    .catch((err) => {
      cache.db = undefined; // retry on the next request
      throw err;
    });
  return cache.db;
}

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("users").createIndex({ username: 1 }, { unique: true }),
    db.collection("users").createIndex({ name: "text", username: "text" }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("sessions").createIndex({ userId: 1 }),
    db.collection("otps").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("pending_signups").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("password_resets").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("ratelimits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ...["entries", "workflows", "roadmaps", "contributions"].map((c) =>
      db.collection(c).createIndex({ owner: 1, id: 1 }, { unique: true }),
    ),
    // /api/data loads each list newest first
    ...["entries", "workflows", "roadmaps", "contributions"].map((c) => db.collection(c).createIndex({ owner: 1, createdAt: -1 })),
    db.collection("meeting_plans").createIndex({ owner: 1, updatedAt: -1 }),
    db.collection("contributions").createIndex({ owner: 1, date: 1 }),
    db.collection("follows").createIndex({ from: 1, to: 1 }, { unique: true }),
    db.collection("follows").createIndex({ to: 1, status: 1 }),
    db.collection("blocks").createIndex({ blocker: 1, blocked: 1 }, { unique: true }),
    db.collection("blocks").createIndex({ blocked: 1 }),
    db.collection("notifications").createIndex({ to: 1, createdAt: -1 }),
    db.collection("uploads").createIndex({ owner: 1, createdAt: -1 }),
    db.collection("conversations").createIndex({ memberIds: 1, updatedAt: -1 }),
    db.collection("conversations").createIndex({ key: 1 }, { unique: true, partialFilterExpression: { key: { $type: "string" } } }),
    db.collection("messages").createIndex({ conv: 1, createdAt: -1 }),
    db.collection("messages").createIndex({ conv: 1, updatedAt: 1 }),
    db.collection("conversations").createIndex({ community: 1 }),
    db.collection("meetings").createIndex({ conv: 1, createdAt: -1 }),
    db.collection("meetings").createIndex({ community: 1, scheduledFor: 1 }),
    db.collection("meetings").createIndex({ invitees: 1, createdAt: -1 }),
    db.collection("signals").createIndex({ meeting: 1, to: 1, createdAt: 1 }),
    db.collection("rooms").createIndex({ conv: 1, updatedAt: -1 }),
    db.collection("rooms").createIndex({ community: 1, updatedAt: -1 }),
    db.collection("rooms").createIndex({ owner: 1, updatedAt: -1 }),
    db.collection("room_updates").createIndex({ room: 1, seq: 1 }),
    db.collection("room_presence").createIndex({ room: 1, user: 1 }, { unique: true }),
    db.collection("room_presence").createIndex({ at: 1 }, { expireAfterSeconds: 120 }),
    db.collection("agent_threads").createIndex({ owner: 1, updatedAt: -1 }),
    db.collection("agent_actions").createIndex({ owner: 1, createdAt: -1 }),
    db.collection("agent_actions").createIndex({ thread: 1 }),
    db.collection("signals").createIndex({ createdAt: 1 }, { expireAfterSeconds: 300 }),
    db.collection("communities").createIndex({ slug: 1 }, { unique: true }),
    db.collection("communities").createIndex({ visibility: 1, memberCount: -1 }),
    db.collection("community_members").createIndex({ community: 1, user: 1 }, { unique: true }),
    db.collection("community_members").createIndex({ user: 1 }),
    db.collection("invites").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
}
