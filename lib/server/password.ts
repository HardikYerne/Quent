import "server-only";
import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import type { Db } from "mongodb";
import { HttpError, safeEqual, sha256, validUsername } from "./auth";
import type { UserDoc } from "./types";
import { passwordProblem } from "@/lib/password-rules";

export { passwordProblem };

/**
 * Passwords. Hashes live in their own `credentials` collection (never on the user document), so no
 * route that reads users can ever send one to a browser by mistake.
 *
 * Hash: scrypt (N=32768, r=8, p=1), 16-byte salt, 64-byte key — stored as `scrypt$N$r$p$salt$key`.
 */

type CredentialDoc = { _id: string; hash: string; updatedAt: Date };
export const credentials = (db: Db) => db.collection<CredentialDoc>("credentials");

const N = 32768;
const R = 8;
const P = 1;
const KEYLEN = 64;

function scrypt(password: string, salt: Buffer, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(password.normalize("NFKC"), salt, KEYLEN, { ...opts, maxmem: 128 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, key] = stored.split("$");
  if (alg !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64url");
  const actual = await scrypt(password, Buffer.from(salt, "base64url"), { N: Number(n), r: Number(r), p: Number(p) });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** A hash of a random password: checked when the account doesn't exist, so timing doesn't reveal that. */
let dummy: Promise<string> | null = null;
export const dummyHash = () => (dummy ??= hashPassword(randomBytes(16).toString("hex")));

/* ---------- Rules (the login page shows the same checklist) ---------- */

export function assertGoodPassword(password: string, ctx: { email?: string; username?: string } = {}) {
  const problem = passwordProblem(password, ctx);
  if (problem) throw new HttpError(400, problem);
}

export async function setPassword(db: Db, userId: string, password: string) {
  await credentials(db).replaceOne({ _id: userId }, { hash: await hashPassword(password), updatedAt: new Date() }, { upsert: true });
  await db.collection<UserDoc>("users").updateOne({ _id: userId }, { $set: { hasPassword: true }, $addToSet: { providers: "password" } });
}

const RESERVED = new Set(["admin", "root", "support", "quant", "midsoft", "api", "login", "settings", "about", "help", "system", "null", "undefined"]);
/** Usernames nobody can pick. */
export const isReserved = (u: string) => RESERVED.has(u);

/* ---------- Finding an account by email or username ---------- */

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

export function findByIdentifier(db: Db, raw: string) {
  const id = raw.trim().toLowerCase().replace(/^@/, "");
  if (EMAIL_RE.test(id)) return db.collection<UserDoc>("users").findOne({ email: id });
  if (validUsername(id)) return db.collection<UserDoc>("users").findOne({ username: id });
  return Promise.resolve(null);
}

/* ---------- One-time codes (sign-up verification, password reset) ---------- */

const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const codeHash = (purpose: string, key: string, code: string) => sha256(`${purpose}:${key}:${code}:${process.env.AUTH_SECRET ?? ""}`);

/** Create a 6-digit code stored (hashed) in `collection` under `key`, with extra fields. */
export async function issueCode(db: Db, collection: string, key: string, extra: Record<string, unknown> = {}) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.collection(collection).replaceOne(
    { _id: key as never },
    { ...extra, hash: codeHash(collection, key, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) },
    { upsert: true },
  );
  return code;
}

/** Check a code; on success the stored document is returned and deleted. */
export async function consumeCode<T extends Record<string, unknown>>(db: Db, collection: string, key: string, code: string): Promise<T> {
  const col = db.collection(collection);
  const doc = await col.findOne({ _id: key as never });
  if (!doc || doc.expiresAt < new Date()) throw new HttpError(400, "That code has expired. Request a new one.");
  if (doc.attempts >= MAX_ATTEMPTS) {
    await col.deleteOne({ _id: key as never });
    throw new HttpError(429, "Too many wrong codes. Request a new one.");
  }
  if (!safeEqual(doc.hash, codeHash(collection, key, code))) {
    await col.updateOne({ _id: key as never }, { $inc: { attempts: 1 } });
    throw new HttpError(400, "Wrong code. Check the email and try again.");
  }
  await col.deleteOne({ _id: key as never });
  return doc as unknown as T;
}

/** Sign the user out everywhere (optionally keeping one session). */
export async function revokeSessions(db: Db, userId: string, keepTokenHash?: string) {
  await db.collection("sessions").deleteMany(keepTokenHash ? { userId, _id: { $ne: keepTokenHash as never } } : { userId });
}
