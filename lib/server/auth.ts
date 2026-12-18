import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Db } from "mongodb";
import { getDb } from "./db";
import type { Privacy, UserDoc } from "./types";

export const SESSION_COOKIE = "quant_session";
const SESSION_DAYS = 30;

export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
export const isProd = process.env.NODE_ENV === "production";

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

export const DEFAULT_PRIVACY: Privacy = {
  profile: "public",
  projects: "everyone",
  activity: "everyone",
  notes: "followers",
  searchable: true,
};

/* ---------- Errors → JSON responses ---------- */

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Wrap a route handler: turns HttpError / config errors into JSON, hides internals otherwise. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
      if (err instanceof Error && err.name === "ConfigError") {
        return Response.json({ error: err.message }, { status: 503 });
      }
      console.error("[api]", err);
      return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
  };
}

/* ---------- CSRF: state-changing requests must come from this site ---------- */

export function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) throw new HttpError(403, "Missing origin");
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    throw new HttpError(403, "Bad origin");
  }
  if (o.host !== host) throw new HttpError(403, "Cross-site request blocked");
}

/* ---------- Sessions ---------- */

/** Starts a session and sets the cookie. Returns the stored id (hash of the token). */
export async function createSession(db: Db, userId: string, req: Request): Promise<string> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.collection("sessions").insertOne({
    _id: sha256(token) as never,
    userId,
    createdAt: new Date(),
    expiresAt,
    ua: (req.headers.get("user-agent") ?? "").slice(0, 200),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return sha256(token);
}

/** The stored id of this request's session (hash of the cookie), if any. */
export async function currentSessionId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token && token.length <= 100 ? sha256(token) : null;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.collection("sessions").deleteOne({ _id: sha256(token) as never });
  }
  jar.delete(SESSION_COOKIE);
}

/** The signed-in user, or null. Banned users and expired sessions count as signed out. */
export async function getUser(): Promise<UserDoc | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const db = await getDb();
  // one round trip: the session joined with its user
  const [row] = await db
    .collection("sessions")
    .aggregate<{ user: UserDoc[] }>([
      { $match: { _id: sha256(token) as never, expiresAt: { $gt: new Date() } } },
      { $limit: 1 },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $project: { user: 1 } },
    ])
    .toArray();
  const user = row?.user[0];
  if (!user || user.banned) return null;
  return user;
}

export async function requireUser(req?: Request): Promise<{ user: UserDoc; db: Db }> {
  if (req) assertSameOrigin(req);
  const user = await getUser();
  if (!user) throw new HttpError(401, "Sign in required");
  return { user, db: await getDb() };
}

export async function requireAdmin(req?: Request) {
  const ctx = await requireUser(req);
  if (ctx.user.role !== "admin") throw new HttpError(404, "Not found");
  return ctx;
}

/* ---------- Rate limiting (fixed window, stored in Mongo so it works across instances) ---------- */

export async function rateLimit(key: string, limit: number, windowSec: number) {
  const db = await getDb();
  const bucket = Math.floor(Date.now() / (windowSec * 1000));
  const id = `${key}:${bucket}`;
  const res = await db.collection("ratelimits").findOneAndUpdate(
    { _id: id as never },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 1) * windowSec * 1000) } },
    { upsert: true, returnDocument: "after" },
  );
  if ((res?.count ?? 0) > limit) throw new HttpError(429, "Too many requests. Please wait a bit and try again.");
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/* ---------- Users ---------- */

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const validUsername = (u: string) => USERNAME_RE.test(u);

async function uniqueUsername(db: Db, base: string): Promise<string> {
  let stem = base
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 15);
  if (stem.length < 3) stem = `user${stem}`;
  for (let i = 0; i < 20; i++) {
    const candidate = i === 0 ? stem : `${stem}${Math.floor(Math.random() * 9000 + 1000)}`;
    if (!(await db.collection("users").findOne({ username: candidate }, { projection: { _id: 1 } }))) return candidate;
  }
  return `user${randomBytes(4).toString("hex")}`;
}

/** Find-or-create the account for a verified email. Accounts are linked across providers by email. */
export async function upsertUser(
  db: Db,
  p: { email: string; name?: string; image?: string; provider: "email" | "google" | "github"; usernameHint?: string },
): Promise<UserDoc> {
  const email = p.email.trim().toLowerCase();
  const users = db.collection<UserDoc>("users");
  const role = email === ADMIN_EMAIL ? "admin" : "user";
  const existing = await users.findOne({ email });
  if (existing) {
    if (existing.banned) throw new HttpError(403, "This account has been suspended.");
    const set: Partial<UserDoc> = { role, lastLoginAt: new Date() };
    if (!existing.image && p.image) set.image = p.image;
    if (!existing.providers.includes(p.provider)) set.providers = [...existing.providers, p.provider];
    await users.updateOne({ _id: existing._id }, { $set: set });
    return { ...existing, ...set };
  }
  return createAccount(db, {
    email,
    username: await uniqueUsername(db, p.usernameHint || email.split("@")[0]),
    name: p.name || email.split("@")[0],
    image: p.image,
    provider: p.provider,
  });
}

/** Insert a new account. The caller has checked the email and username are free (unique indexes back this up). */
export async function createAccount(
  db: Db,
  p: { email: string; username: string; name: string; image?: string; provider: UserDoc["providers"][number] },
): Promise<UserDoc> {
  const email = p.email.trim().toLowerCase();
  const user: UserDoc = {
    _id: randomToken(12),
    email,
    username: p.username,
    name: p.name.trim().slice(0, 60) || p.username,
    bio: "",
    image: p.image ?? "",
    role: email === ADMIN_EMAIL ? "admin" : "user",
    providers: [p.provider],
    privacy: DEFAULT_PRIVACY,
    banned: false,
    createdAt: new Date(),
    lastLoginAt: new Date(),
  };
  try {
    await db.collection<UserDoc>("users").insertOne(user);
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, "That email or username was just taken. Try another.");
    throw e;
  }
  return user;
}

/** What the signed-in user may see about themselves. */
export function selfView(u: UserDoc) {
  return {
    id: u._id,
    email: u.email,
    username: u.username,
    name: u.name,
    bio: u.bio,
    image: u.image,
    role: u.role,
    providers: u.providers,
    hasPassword: Boolean(u.hasPassword),
    privacy: u.privacy,
    favorites: u.favorites ?? [],
    createdAt: u.createdAt,
  };
}

/** What anyone else may see about a user. Never includes the email. */
export function publicView(u: UserDoc) {
  return { id: u._id, username: u.username, name: u.name, bio: u.bio, image: u.image, createdAt: u.createdAt };
}

export function appUrl(req: Request): string {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || new URL(req.url).protocol.replace(":", "");
  const here = host ? `${proto}://${host}` : new URL(req.url).origin;
  const set = process.env.APP_URL?.trim().replace(/^["']|["']$/g, "");
  const local = (u: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(u);
  // An APP_URL copied from local development (http://localhost:3000) is ignored on the live site: otherwise
  // Google would send people back to localhost after signing in.
  if (!set || set === "[SENSITIVE]" || (local(set) && !local(here))) return here.replace(/\/$/, "");
  return set.replace(/\/$/, "");
}
