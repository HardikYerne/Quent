"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

/**
 * End-to-end encryption for secret chats (1:1).
 *
 * - Each browser makes an ECDH P-256 key pair. The private key is created non-extractable and kept
 *   in IndexedDB: it never leaves this device, not even to Quant's servers.
 * - The public key is published to /api/e2ee/key.
 * - Per message: shared secret = ECDH(my private, their public) → HKDF-SHA-256 → AES-256-GCM key.
 *   A fresh 12-byte nonce each time, and the conversation id as associated data, so a message
 *   can't be replayed into another chat.
 * - The server stores only ciphertext plus the two public keys used, so both sides can decrypt.
 *
 * Trade-off (said plainly in the UI): keys live in one browser. Using secret chats on a new device
 * makes a new key; messages encrypted for the old key can't be read there.
 */

export type Enc = { ct: string; iv: string; spub: string; rpub: string };
export type DeviceKeys = { priv: CryptoKey; pub: string };

/** Plaintext of messages already decrypted (or just sent) in this tab, by ciphertext. Never stored. */
const plain = new Map<string, string>();
export const rememberPlain = (ct: string, text: string) => {
  if (plain.size > 2000) plain.delete(plain.keys().next().value!);
  plain.set(ct, text);
};
export const plainFor = (ct: string) => plain.get(ct);

const te = new TextEncoder();
const td = new TextDecoder();
export const toB64 = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = "";
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const supported = () => typeof window !== "undefined" && Boolean(window.crypto?.subtle) && "indexedDB" in window;

/* ---------- key storage (IndexedDB) ---------- */

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("quant-e2ee", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("keys");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const r = db.transaction("keys").objectStore("keys").get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
  });
}
async function idbPut(key: string, value: unknown) {
  const db = await idb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("keys", "readwrite");
    tx.objectStore("keys").put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** This device's key pair for the signed-in user, created on first use. */
async function deviceKeys(userId: string): Promise<DeviceKeys> {
  const existing = await idbGet<DeviceKeys>(`k:${userId}`);
  if (existing) return existing;
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"])) as CryptoKeyPair;
  const keys = { priv: pair.privateKey, pub: toB64(await crypto.subtle.exportKey("raw", pair.publicKey)) };
  await idbPut(`k:${userId}`, keys);
  return keys;
}

/* ---------- crypto ---------- */

const derived = new Map<string, Promise<CryptoKey>>();
function sharedKey(mine: DeviceKeys, theirPub: string): Promise<CryptoKey> {
  const id = `${mine.pub}|${theirPub}`;
  if (!derived.has(id)) {
    derived.set(
      id,
      (async () => {
        const pub = await crypto.subtle.importKey("raw", fromB64(theirPub), { name: "ECDH", namedCurve: "P-256" }, false, []);
        const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, mine.priv, 256);
        const hk = await crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
        const salt = await crypto.subtle.digest("SHA-256", te.encode([mine.pub, theirPub].sort().join("|")));
        return crypto.subtle.deriveKey(
          { name: "HKDF", hash: "SHA-256", salt, info: te.encode("quant-secret-chat-v1") },
          hk,
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt", "decrypt"],
        );
      })(),
    );
  }
  return derived.get(id)!;
}

export async function encrypt(mine: DeviceKeys, theirPub: string, convId: string, text: string): Promise<Enc> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await sharedKey(mine, theirPub);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(convId) }, key, te.encode(JSON.stringify({ t: text })));
  return { ct: toB64(ct), iv: toB64(iv), spub: mine.pub, rpub: theirPub };
}

export class WrongDeviceError extends Error {}

export async function decrypt(mine: DeviceKeys, convId: string, enc: Enc): Promise<string> {
  const other = enc.spub === mine.pub ? enc.rpub : enc.rpub === mine.pub ? enc.spub : null;
  if (!other) throw new WrongDeviceError("Encrypted for another device");
  const key = await sharedKey(mine, other);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(enc.iv), additionalData: te.encode(convId) }, key, fromB64(enc.ct));
  return String((JSON.parse(td.decode(pt)) as { t?: unknown }).t ?? "");
}

/** Short code both people can compare (in person or on a call) to rule out a swapped key. */
export async function safetyCode(a: string, b: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode([a, b].sort().join("|"))));
  const groups: string[] = [];
  for (let i = 0; i < 6; i++) groups.push(String(((h[i * 3] << 16) | (h[i * 3 + 1] << 8) | h[i * 3 + 2]) % 100000).padStart(5, "0"));
  return groups.join(" ");
}

/* ---------- setup ---------- */

export type SetupState = "unsupported" | "loading" | "ready" | "other-device";

/**
 * Make sure this device has a key and it's the one published. If another device's key is
 * published, ask before taking over (that device loses access to new secret messages).
 */
export function useDeviceKeys(userId: string | undefined) {
  const [state, setState] = useState<SetupState>("loading");
  const [keys, setKeys] = useState<DeviceKeys | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!userId) return;
    if (!supported()) return setState("unsupported");
    let stop = false;
    (async () => {
      const k = await deviceKeys(userId);
      const srv = await api<{ pub: string | null }>("/api/e2ee/key");
      if (stop) return;
      setKeys(k);
      if (!srv.pub) {
        await api("/api/e2ee/key", { method: "PUT", body: { pub: k.pub } });
        if (!stop) setState("ready");
      } else setState(srv.pub === k.pub ? "ready" : "other-device");
    })().catch(() => !stop && setState("unsupported"));
    return () => {
      stop = true;
    };
  }, [userId, version]);

  const takeOver = useCallback(async () => {
    if (!keys) return;
    await api("/api/e2ee/key", { method: "PUT", body: { pub: keys.pub } });
    setVersion((v) => v + 1);
  }, [keys]);

  return { state, keys, takeOver };
}

/** Make sure secret chats are set up on this device (used before starting one). */
export async function ensureKeys(userId: string): Promise<"ready" | "other-device" | "unsupported"> {
  if (!supported()) return "unsupported";
  const k = await deviceKeys(userId);
  const srv = await api<{ pub: string | null }>("/api/e2ee/key");
  if (!srv.pub) {
    await api("/api/e2ee/key", { method: "PUT", body: { pub: k.pub } });
    return "ready";
  }
  return srv.pub === k.pub ? "ready" : "other-device";
}

export async function adoptThisDevice(userId: string) {
  const k = await deviceKeys(userId);
  await api("/api/e2ee/key", { method: "PUT", body: { pub: k.pub } });
}

/** The other person's current public key, refreshed every minute (detects a new device). */
export function usePeerKey(peerId: string | undefined) {
  const [pub, setPub] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!peerId) return;
    let stop = false;
    const load = () =>
      api<{ pub: string | null }>(`/api/e2ee/key?user=${peerId}`)
        .then((r) => !stop && setPub(r.pub))
        .catch(() => !stop && setPub(null));
    load();
    const t = setInterval(() => !document.hidden && load(), 60_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [peerId]);
  return pub;
}
